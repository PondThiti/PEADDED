import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { tr } from '../shared/i18n';
import type {
  AIAppliedEditResult,
  AIFileEditAction,
  AIProposedFileEdit,
  AppLanguage,
} from '../shared/types';

const SKIP_DIRS = new Set(['.peadded_backup', 'node_modules', '.git', '.vscode']);
const TEXT_EXTS = new Set([
  '.json',
  '.mcmeta',
  '.lang',
  '.txt',
  '.md',
  '.js',
  '.ts',
  '.mjs',
  '.cjs',
  '.yml',
  '.yaml',
  '.ini',
  '.cfg',
  '.log',
]);

const PRIORITY_PACK_FILES = [
  'manifest.json',
  'ui/_ui_defs.json',
  'nomedesu_config/config.json',
  'betmc_config/config.json',
  'sounds/sound_definitions.json',
  'ui/_global_variables.json',
];

interface AiEditUndoEntry {
  relPath: string;
  existed: boolean;
  previousContent: Buffer | null;
}

interface AiEditUndoSnapshot {
  id: string;
  targetDir: string;
  createdAt: number;
  entries: AiEditUndoEntry[];
}

const aiEditUndoStore = new Map<string, AiEditUndoSnapshot>();

export function normalizeSafeRelPath(rawPath: string): string | null {
  const trimmed = rawPath.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
  if (!trimmed || trimmed.includes('\0')) return null;
  if (/^[a-zA-Z]:/.test(trimmed)) return null;
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.some((p) => p === '..' || p === '.')) return null;
  return parts.join('/');
}

function safeRealpath(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function isRealpathInsideRoot(rootReal: string, candidatePath: string): boolean {
  let probe = path.resolve(candidatePath);
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const probeReal = safeRealpath(probe);
  const normRoot = process.platform === 'win32' ? rootReal.toLowerCase() : rootReal;
  const normProbe = process.platform === 'win32' ? probeReal.toLowerCase() : probeReal;
  return normProbe === normRoot || normProbe.startsWith(normRoot + path.sep);
}

function resolveInsideDir(targetDir: string, relPath: string, allowRoot = false): string | null {
  const root = path.resolve(targetDir);
  const rootReal = safeRealpath(root);
  const trimmed = relPath.trim().replace(/\\/g, '/');
  if (allowRoot && (!trimmed || trimmed === '.' || trimmed === './' || trimmed === '/')) {
    return root;
  }
  const safe = normalizeSafeRelPath(relPath);
  if (!safe) return null;
  const full = path.resolve(root, safe);
  const normRoot = process.platform === 'win32' ? root.toLowerCase() : root;
  const normFull = process.platform === 'win32' ? full.toLowerCase() : full;
  if (normFull !== normRoot && !normFull.startsWith(normRoot + path.sep)) {
    return null;
  }
  if (!isRealpathInsideRoot(rootReal, full)) {
    return null;
  }
  return full;
}

export function isWritableDirectory(targetDir?: string): targetDir is string {
  if (!targetDir || !targetDir.trim()) return false;
  try {
    return fs.existsSync(targetDir) && fs.statSync(targetDir).isDirectory();
  } catch {
    return false;
  }
}

function walkWorkspaceFiles(rootDir: string, maxFiles = 1500): string[] {
  const results: string[] = [];

  function walk(dir: string, relBase: string): void {
    if (results.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      if (SKIP_DIRS.has(entry.name)) continue;
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else if (entry.isFile()) {
        results.push(rel.replace(/\\/g, '/'));
      }
    }
  }

  walk(rootDir, '');
  return results;
}

/**
 * Automatically finds any addon files mentioned by path, filename, or screen stem in text (prompt / history),
 * strictly within the active addon folder.
 */
export function extractMentionedRelPathsFromText(targetDir: string, text: string): string[] {
  if (!isWritableDirectory(targetDir) || !text.trim()) return [];
  const allFiles = walkWorkspaceFiles(targetDir, 1500);
  const textFiles = allFiles.filter((f) => TEXT_EXTS.has(path.extname(f).toLowerCase()));
  const lowerText = text.toLowerCase().replace(/\\/g, '/');
  const matched: string[] = [];
  const seen = new Set<string>();

  const push = (rel: string) => {
    if (!seen.has(rel)) {
      seen.add(rel);
      matched.push(rel);
    }
  };

  // 1. Exact relative path matches (e.g. "ui/chat_screen.json")
  for (const rel of textFiles) {
    if (lowerText.includes(rel.toLowerCase())) {
      push(rel);
    }
  }

  // 2. Exact filename matches (e.g. "chat_screen.json")
  for (const rel of textFiles) {
    const base = path.basename(rel).toLowerCase();
    if (base.length >= 5 && lowerText.includes(base)) {
      push(rel);
    }
  }

  // 3. Stem matches for UI/config JSON files (e.g. "chat_screen", "start_screen", "sound_definitions")
  for (const rel of textFiles) {
    const ext = path.extname(rel).toLowerCase();
    if (ext !== '.json') continue;
    const stem = path.basename(rel, ext).toLowerCase();
    if (stem.length >= 6 && stem.includes('_')) {
      const re = new RegExp(`(?<![a-z0-9_])${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9_])`, 'i');
      if (re.test(lowerText)) {
        push(rel);
      }
    }
  }

  return matched.slice(0, 12);
}

export function listAddonDirectory(targetDir: string, relSubdir = ''): string {
  if (!isWritableDirectory(targetDir)) {
    return '[ERROR] Active addon folder is unavailable.';
  }
  const full = resolveInsideDir(targetDir, relSubdir, true);
  if (!full) {
    return `[ACCESS DENIED] Path "${relSubdir}" is outside the active addon folder.`;
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) {
    return `[NOT FOUND] Directory "${relSubdir || '/'}" does not exist inside this addon folder.`;
  }

  try {
    const entries = fs
      .readdirSync(full, { withFileTypes: true })
      .filter((e) => !SKIP_DIRS.has(e.name) && !e.isSymbolicLink())
      .sort((a, b) => {
        if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    if (entries.length === 0) {
      return `Directory "${relSubdir || '/'}" is empty.`;
    }

    const lines = entries.slice(0, 120).map((e) => {
      const itemFull = path.join(full, e.name);
      if (e.isDirectory()) return `[DIR]  ${e.name}/`;
      try {
        const st = fs.statSync(itemFull);
        return `[FILE] ${e.name} (${st.size} bytes)`;
      } catch {
        return `[FILE] ${e.name}`;
      }
    });
    const more = entries.length > 120 ? `\n... (+${entries.length - 120} more entries)` : '';
    return `Listing of "${relSubdir || '/'}" (addon folder only):\n${lines.join('\n')}${more}`;
  } catch (err) {
    return `[ERROR] Failed to list directory: ${err instanceof Error ? err.message : String(err)}`;
  }
}

export function readAddonFile(
  targetDir: string,
  relPath: string,
  startLine?: number,
  endLine?: number,
): { ok: boolean; normalizedPath?: string; output: string } {
  if (!isWritableDirectory(targetDir)) {
    return { ok: false, output: '[ERROR] Active addon folder is unavailable.' };
  }
  const safe = normalizeSafeRelPath(relPath);
  const full = safe ? resolveInsideDir(targetDir, safe, false) : null;
  if (!safe || !full) {
    return {
      ok: false,
      output: `[ACCESS DENIED] "${relPath}" is outside the active addon folder. Only relative paths inside this addon are allowed.`,
    };
  }
  if (!fs.existsSync(full)) {
    return { ok: false, output: `[NOT FOUND] File "${safe}" does not exist in this addon folder.` };
  }
  try {
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      return { ok: true, normalizedPath: safe, output: listAddonDirectory(targetDir, safe) };
    }
    const ext = path.extname(safe).toLowerCase();
    if (!TEXT_EXTS.has(ext) && stat.size > 4096) {
      return {
        ok: true,
        normalizedPath: safe,
        output: `FILE: ${safe}\n[Binary asset (${ext || 'unknown'}), ${stat.size} bytes — text preview skipped]`,
      };
    }
    if (stat.size > 512_000) {
      return {
        ok: false,
        normalizedPath: safe,
        output: `[TOO LARGE] File "${safe}" is ${stat.size} bytes (limit 512 KB).`,
      };
    }

    const raw = fs.readFileSync(full, 'utf8');
    if (raw.includes('\0')) {
      return {
        ok: true,
        normalizedPath: safe,
        output: `FILE: ${safe}\n[Binary file, ${stat.size} bytes]`,
      };
    }

    const allLines = raw.split(/\r?\n/);
    const totalLines = allLines.length;
    const fromIdx =
      typeof startLine === 'number' && Number.isFinite(startLine) && startLine >= 1
        ? Math.min(totalLines, Math.floor(startLine)) - 1
        : 0;
    const toIdx =
      typeof endLine === 'number' && Number.isFinite(endLine) && endLine >= fromIdx + 1
        ? Math.min(totalLines, Math.floor(endLine))
        : totalLines;

    const MAX_CHARS = 15_000;
    const outLines: string[] = [];
    let charCount = 0;
    let lastIncludedLine = fromIdx;

    for (let i = fromIdx; i < toIdx; i++) {
      const formatted = `${i + 1}: ${allLines[i]}`;
      if (charCount + formatted.length + 1 > MAX_CHARS && outLines.length > 0) {
        break;
      }
      outLines.push(formatted);
      charCount += formatted.length + 1;
      lastIncludedLine = i + 1;
    }

    const rangeNote =
      lastIncludedLine < totalLines
        ? `\n... [showing lines ${fromIdx + 1}-${lastIncludedLine} of ${totalLines}; request start="${lastIncludedLine + 1}" end="${Math.min(totalLines, lastIncludedLine + 300)}" for more]`
        : '';

    return {
      ok: true,
      normalizedPath: safe,
      output: `--- FILE: ${safe} (lines ${fromIdx + 1}-${lastIncludedLine} of ${totalLines}) ---\n${outLines.join('\n')}${rangeNote}`,
    };
  } catch (err) {
    return {
      ok: false,
      output: `[ERROR] Failed to read "${safe}": ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function searchAddonFiles(targetDir: string, query: string): string {
  if (!isWritableDirectory(targetDir)) {
    return '[ERROR] Active addon folder is unavailable.';
  }
  const cleanQuery = query.trim();
  if (!cleanQuery) return '[ERROR] Empty search query.';
  const lowerQ = cleanQuery.toLowerCase();
  const allFiles = walkWorkspaceFiles(targetDir, 1500);
  const hits: string[] = [];

  for (const rel of allFiles) {
    if (hits.length >= 40) break;
    const ext = path.extname(rel).toLowerCase();
    if (!TEXT_EXTS.has(ext)) continue;
    const full = resolveInsideDir(targetDir, rel, false);
    if (!full) continue;
    try {
      const stat = fs.statSync(full);
      if (!stat.isFile() || stat.size > 350_000) continue;
      const raw = fs.readFileSync(full, 'utf8');
      if (!raw.toLowerCase().includes(lowerQ)) continue;
      const lines = raw.split(/\r?\n/);
      for (let i = 0; i < lines.length && hits.length < 40; i++) {
        if (lines[i].toLowerCase().includes(lowerQ)) {
          hits.push(`${rel}:${i + 1}: ${lines[i].trim().slice(0, 180)}`);
        }
      }
    } catch {
      // skip unreadable
    }
  }

  if (hits.length === 0) {
    return `No matches found for "${cleanQuery}" inside this addon folder.`;
  }
  return `Search results for "${cleanQuery}" (${hits.length} match${hits.length === 1 ? '' : 'es'}):\n${hits.join('\n')}`;
}

export interface AddonInspectRequest {
  type: 'read' | 'list' | 'search';
  path?: string;
  start?: number;
  end?: number;
  query?: string;
}

export function parseAddonInspectRequests(rawReply: string): {
  requests: AddonInspectRequest[];
  cleanedText: string;
} {
  const requests: AddonInspectRequest[] = [];
  let cleaned = rawReply;

  const readRegex = /<<<PEADDED_READ\s+([^>]*?)>>>(?:\s*<<<END_PEADDED_READ>>>)?/gi;
  cleaned = cleaned.replace(readRegex, (_full, attrRaw: string) => {
    const attrs = parseAttributes(attrRaw);
    const p = attrs.path || attrs.file || '';
    if (p) {
      const startNum = attrs.start ? Number.parseInt(attrs.start, 10) : undefined;
      const endNum = attrs.end ? Number.parseInt(attrs.end, 10) : undefined;
      requests.push({
        type: 'read',
        path: p,
        start: Number.isFinite(startNum) ? startNum : undefined,
        end: Number.isFinite(endNum) ? endNum : undefined,
      });
    }
    return '';
  });

  const listRegex = /<<<PEADDED_LIST(?:\s+([^>]*?))?>>>(?:\s*<<<END_PEADDED_LIST>>>)?/gi;
  cleaned = cleaned.replace(listRegex, (_full, attrRaw: string) => {
    const attrs = parseAttributes(attrRaw || '');
    requests.push({
      type: 'list',
      path: attrs.path || attrs.dir || '',
    });
    return '';
  });

  const searchRegex = /<<<PEADDED_SEARCH\s+([^>]*?)>>>(?:\s*<<<END_PEADDED_SEARCH>>>)?/gi;
  cleaned = cleaned.replace(searchRegex, (_full, attrRaw: string) => {
    const attrs = parseAttributes(attrRaw);
    const q = attrs.query || attrs.text || attrs.pattern || '';
    if (q) {
      requests.push({ type: 'search', query: q });
    }
    return '';
  });

  return {
    requests: requests.slice(0, 8),
    cleanedText: cleaned.replace(/\n{3,}/g, '\n\n').trim(),
  };
}

export function executeAddonInspectRequests(
  targetDir: string,
  requests: AddonInspectRequest[],
): { outputText: string; inspectedPaths: string[] } {
  const outputs: string[] = [];
  const inspectedPaths: string[] = [];

  for (const req of requests.slice(0, 6)) {
    if (req.type === 'read' && req.path) {
      const res = readAddonFile(targetDir, req.path, req.start, req.end);
      outputs.push(res.output);
      if (res.ok && res.normalizedPath && !inspectedPaths.includes(res.normalizedPath)) {
        inspectedPaths.push(res.normalizedPath);
      }
    } else if (req.type === 'list') {
      outputs.push(listAddonDirectory(targetDir, req.path || ''));
      const label = req.path?.trim() ? `${req.path.trim().replace(/\/+$/, '')}/` : '/';
      if (!inspectedPaths.includes(label)) inspectedPaths.push(label);
    } else if (req.type === 'search' && req.query) {
      outputs.push(searchAddonFiles(targetDir, req.query));
    }
  }

  return {
    outputText: outputs.join('\n\n'),
    inspectedPaths,
  };
}

export function collectWorkspaceContext(
  targetDir: string,
  focusFiles: string[] = [],
  lang: AppLanguage = 'th',
  maxTotalChars = 18_000,
): string {
  if (!isWritableDirectory(targetDir)) return '';

  const allFiles = walkWorkspaceFiles(targetDir, 1500);
  const sections: string[] = [];
  sections.push(
    `${tr(lang, 'โฟลเดอร์แอดออนที่กำลังทำงาน (เข้าถึงได้เฉพาะโฟลเดอร์นี้เท่านั้น)', 'Active addon folder (access strictly scoped to this folder only)')}: ${path.basename(targetDir)}`,
  );

  if (allFiles.length > 0) {
    // Show ALL text/JSON/UI files first, and summarize large binary folders so UI files are never hidden!
    const textFiles: string[] = [];
    const binaryCountsByDir = new Map<string, number>();

    for (const rel of allFiles) {
      const ext = path.extname(rel).toLowerCase();
      if (TEXT_EXTS.has(ext)) {
        textFiles.push(rel);
      } else {
        const dir = path.posix.dirname(rel);
        const key = dir === '.' ? '(root assets)' : `${dir}/`;
        binaryCountsByDir.set(key, (binaryCountsByDir.get(key) || 0) + 1);
      }
    }

    const shownText = textFiles.slice(0, 160);
    const listLines = [...shownText];
    if (textFiles.length > shownText.length) {
      listLines.push(`... (+${textFiles.length - shownText.length} more text/JSON files — use PEADDED_LIST to inspect)`);
    }
    if (binaryCountsByDir.size > 0) {
      const assetSummary = Array.from(binaryCountsByDir.entries())
        .slice(0, 20)
        .map(([dir, cnt]) => `${dir} (${cnt} binary assets)`);
      listLines.push(...assetSummary);
    }
    sections.push(`${tr(lang, 'รายชื่อไฟล์ในโฟลเดอร์แอดออน', 'Addon workspace files')}:\n${listLines.join('\n')}`);
  } else {
    sections.push(tr(lang, '(โฟลเดอร์ยังว่างอยู่)', '(Folder is currently empty)'));
    return sections.join('\n\n');
  }

  const normalizedFocus = focusFiles
    .map((f) => normalizeSafeRelPath(f))
    .filter((f): f is string => Boolean(f));

  const orderedCandidates: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (rel: string) => {
    if (!seen.has(rel)) {
      seen.add(rel);
      orderedCandidates.push(rel);
    }
  };

  for (const rel of normalizedFocus) pushUnique(rel);
  for (const rel of PRIORITY_PACK_FILES) {
    if (allFiles.includes(rel)) pushUnique(rel);
  }
  for (const rel of allFiles) {
    const ext = path.extname(rel).toLowerCase();
    if (TEXT_EXTS.has(ext)) pushUnique(rel);
  }

  let budget = maxTotalChars;
  const fileBlocks: string[] = [];

  for (const rel of orderedCandidates) {
    if (budget < 300) break;
    const full = resolveInsideDir(targetDir, rel);
    if (!full || !fs.existsSync(full)) continue;
    try {
      const stat = fs.statSync(full);
      if (!stat.isFile() || stat.size > 220_000) continue;
      const raw = fs.readFileSync(full, 'utf8');
      const isFocus = normalizedFocus.includes(rel);
      const perFileLimit = isFocus ? 7500 : 2400;
      const maxLen = Math.min(perFileLimit, budget);
      const snippet =
        raw.length > maxLen
          ? `${raw.slice(0, maxLen)}\n... [truncated ${raw.length - maxLen} chars — use <<<PEADDED_READ path="${rel}">>> to read more]`
          : raw;
      fileBlocks.push(`--- FILE: ${rel} ---\n${snippet}`);
      budget -= snippet.length + rel.length + 24;
    } catch {
      // skip unreadable file
    }
  }

  if (fileBlocks.length > 0) {
    sections.push(
      `${tr(lang, 'เนื้อหาไฟล์ที่โหลดไว้เบื้องต้น (สามารถขอเปิดดูไฟล์อื่นในโฟลเดอร์แอดออนนี้เพิ่มได้ด้วย PEADDED_READ)', 'Preloaded addon files (use PEADDED_READ to open any other file inside this addon folder)')}:\n${fileBlocks.join('\n\n')}`,
    );
  }

  return sections.join('\n\n');
}

function stripOuterCodeFence(body: string): string {
  const trimmed = body.replace(/^\r?\n/, '').replace(/\r?\n$/, '');
  const fenceMatch = trimmed.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (fenceMatch) {
    return fenceMatch[1];
  }
  return trimmed;
}

function parseAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_][a-zA-Z0-9_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrText)) !== null) {
    attrs[match[1].toLowerCase()] = (match[2] ?? match[3] ?? match[4] ?? '').trim();
  }
  return attrs;
}

export function parseProposedFileEdits(
  rawReply: string,
  targetDir?: string,
  lang: AppLanguage = 'th',
): { cleanedContent: string; proposedEdits: AIProposedFileEdit[] } {
  if (!isWritableDirectory(targetDir)) {
    return { cleanedContent: rawReply.trim(), proposedEdits: [] };
  }

  const byRelPath = new Map<string, Omit<AIProposedFileEdit, 'id'>>();
  let cleaned = rawReply;

  // Format 1: <<<PEADDED_EDIT path="..." action="write|delete" summary="...">>> ... <<<END_PEADDED_EDIT>>>
  const tagRegex = /<<<PEADDED_EDIT\s+([^>]*?)>>>([\s\S]*?)<<<END_PEADDED_EDIT>>>/g;
  cleaned = cleaned.replace(tagRegex, (_full, attrRaw: string, bodyRaw: string) => {
    const attrs = parseAttributes(attrRaw);
    const relPath = normalizeSafeRelPath(attrs.path || attrs.file || '');
    if (!relPath) return '';
    const actionRaw = (attrs.action || 'write').toLowerCase();
    const action: AIFileEditAction = actionRaw === 'delete' ? 'delete' : 'write';
    const summary =
      attrs.summary ||
      (action === 'delete'
        ? tr(lang, `ลบไฟล์ ${relPath}`, `Delete ${relPath}`)
        : tr(lang, `แก้ไขไฟล์ ${relPath}`, `Update ${relPath}`));
    const content = action === 'delete' ? '' : stripOuterCodeFence(bodyRaw);
    byRelPath.set(relPath, { relPath, action, summary, content });
    return '';
  });

  // Format 2 (fallback): ```peadded-edit { "path": ..., "action": ..., "content": ... } ```
  const jsonFenceRegex = /```peadded-(?:edit|file-edit)\s*\r?\n([\s\S]*?)```/gi;
  cleaned = cleaned.replace(jsonFenceRegex, (_full, jsonBody: string) => {
    try {
      const parsed = JSON.parse(jsonBody.trim()) as
        | { path?: string; file?: string; action?: string; summary?: string; content?: string }
        | Array<{ path?: string; file?: string; action?: string; summary?: string; content?: string }>;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        const relPath = normalizeSafeRelPath(item?.path || item?.file || '');
        if (!relPath) continue;
        const action: AIFileEditAction =
          String(item?.action || 'write').toLowerCase() === 'delete' ? 'delete' : 'write';
        const summary =
          typeof item?.summary === 'string' && item.summary.trim()
            ? item.summary.trim()
            : action === 'delete'
              ? tr(lang, `ลบไฟล์ ${relPath}`, `Delete ${relPath}`)
              : tr(lang, `แก้ไขไฟล์ ${relPath}`, `Update ${relPath}`);
        const content = action === 'delete' ? '' : typeof item?.content === 'string' ? item.content : '';
        byRelPath.set(relPath, { relPath, action, summary, content });
      }
      return '';
    } catch {
      return _full;
    }
  });

  const proposedEdits: AIProposedFileEdit[] = [];
  for (const edit of byRelPath.values()) {
    const full = resolveInsideDir(targetDir, edit.relPath);
    if (!full) continue;
    let existedBefore = false;
    let originalContent = '';
    try {
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        existedBefore = true;
        const stat = fs.statSync(full);
        if (stat.size <= 160_000) {
          originalContent = fs.readFileSync(full, 'utf8');
        }
      }
    } catch {
      // ignore read failure
    }
    proposedEdits.push({
      id: crypto.randomUUID(),
      ...edit,
      existedBefore,
      originalContent,
    });
  }

  let cleanedContent = cleaned.replace(/\n{3,}/g, '\n\n').trim();
  if (proposedEdits.length > 0 && !cleanedContent) {
    cleanedContent = tr(
      lang,
      `เตรียมแผนแก้ไขไว้ ${proposedEdits.length} ไฟล์แล้ว ต้องการให้แก้ไขไฟล์เหล่านี้เลยไหม?`,
      `Prepared changes for ${proposedEdits.length} file(s). Would you like me to apply them now?`,
    );
  }

  return { cleanedContent, proposedEdits };
}

export function applyAiFileEditsToFolder(
  targetDir: string,
  edits: Array<{ relPath: string; action: AIFileEditAction; content: string }>,
): AIAppliedEditResult {
  if (!isWritableDirectory(targetDir)) {
    return {
      appliedCount: 0,
      undoId: null,
      changedFiles: [],
      skippedFiles: edits.map((e) => e.relPath),
    };
  }

  const backedUp = new Map<string, AiEditUndoEntry>();
  const changedFiles: string[] = [];
  const skippedFiles: string[] = [];

  for (const edit of edits) {
    const safeRel = normalizeSafeRelPath(edit.relPath);
    const full = safeRel ? resolveInsideDir(targetDir, safeRel) : null;
    if (!safeRel || !full) {
      skippedFiles.push(edit.relPath);
      continue;
    }

    if (!backedUp.has(safeRel)) {
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        backedUp.set(safeRel, {
          relPath: safeRel,
          existed: true,
          previousContent: fs.readFileSync(full),
        });
      } else {
        backedUp.set(safeRel, {
          relPath: safeRel,
          existed: false,
          previousContent: null,
        });
      }
    }

    try {
      if (edit.action === 'delete') {
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          fs.unlinkSync(full);
          changedFiles.push(safeRel);
        } else {
          skippedFiles.push(safeRel);
        }
      } else {
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, edit.content, 'utf8');
        changedFiles.push(safeRel);
      }
    } catch {
      skippedFiles.push(safeRel);
    }
  }

  let undoId: string | null = null;
  if (changedFiles.length > 0 && backedUp.size > 0) {
    undoId = crypto.randomUUID();
    aiEditUndoStore.set(undoId, {
      id: undoId,
      targetDir,
      createdAt: Date.now(),
      entries: Array.from(backedUp.values()),
    });
    if (aiEditUndoStore.size > 15) {
      const oldestKey = aiEditUndoStore.keys().next().value;
      if (oldestKey) aiEditUndoStore.delete(oldestKey);
    }
  }

  return {
    appliedCount: changedFiles.length,
    undoId,
    changedFiles,
    skippedFiles,
  };
}

export function undoAiFileEditsById(undoId: string): { restoredCount: number } {
  const snapshot = aiEditUndoStore.get(undoId);
  if (!snapshot) return { restoredCount: 0 };

  let restoredCount = 0;
  for (const entry of snapshot.entries) {
    const full = resolveInsideDir(snapshot.targetDir, entry.relPath);
    if (!full) continue;
    try {
      if (entry.existed && entry.previousContent !== null) {
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, entry.previousContent);
        restoredCount++;
      } else if (!entry.existed && fs.existsSync(full)) {
        fs.unlinkSync(full);
        restoredCount++;
      }
    } catch {
      // continue restoring others
    }
  }

  aiEditUndoStore.delete(undoId);
  return { restoredCount };
}
