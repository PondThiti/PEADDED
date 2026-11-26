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

function resolveInsideDir(targetDir: string, relPath: string): string | null {
  const safe = normalizeSafeRelPath(relPath);
  if (!safe) return null;
  const root = path.resolve(targetDir);
  const full = path.resolve(root, safe);
  if (full !== root && !full.startsWith(root + path.sep)) {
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

function walkWorkspaceFiles(rootDir: string, maxFiles = 200): string[] {
  const results: string[] = [];

  function walk(dir: string, relBase: string): void {
    if (results.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      if (SKIP_DIRS.has(entry.name)) continue;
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

export function collectWorkspaceContext(
  targetDir: string,
  focusFiles: string[] = [],
  lang: AppLanguage = 'th',
  maxTotalChars = 11_500,
): string {
  if (!isWritableDirectory(targetDir)) return '';

  const allFiles = walkWorkspaceFiles(targetDir, 180);
  const sections: string[] = [];
  sections.push(
    `${tr(lang, 'โฟลเดอร์โปรเจกต์ที่กำลังทำงาน', 'Active workspace folder')}: ${path.basename(targetDir)}`,
  );

  if (allFiles.length > 0) {
    const shownList = allFiles.slice(0, 75);
    const more = allFiles.length > shownList.length ? `\n... (+${allFiles.length - shownList.length} files)` : '';
    sections.push(`${tr(lang, 'รายชื่อไฟล์ในโฟลเดอร์', 'Workspace files')}:\n${shownList.join('\n')}${more}`);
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
      if (!stat.isFile() || stat.size > 160_000) continue;
      const raw = fs.readFileSync(full, 'utf8');
      const isFocus = normalizedFocus.includes(rel);
      const perFileLimit = isFocus ? 3600 : 2200;
      const maxLen = Math.min(perFileLimit, budget);
      const snippet =
        raw.length > maxLen
          ? `${raw.slice(0, maxLen)}\n... [truncated ${raw.length - maxLen} chars]`
          : raw;
      fileBlocks.push(`--- FILE: ${rel} ---\n${snippet}`);
      budget -= snippet.length + rel.length + 24;
    } catch {
      // skip unreadable file
    }
  }

  if (fileBlocks.length > 0) {
    sections.push(
      `${tr(lang, 'เนื้อหาไฟล์ปัจจุบันในโปรเจกต์', 'Current workspace file contents')}:\n${fileBlocks.join('\n\n')}`,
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
