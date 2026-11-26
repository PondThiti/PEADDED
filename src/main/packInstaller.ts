import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import type { InstalledPackEntry } from '../shared/types';
import { stripJsonComments } from '../error_checker/scanner';

const ICON_CANDIDATES: Array<{ file: string; mime: string }> = [
  { file: 'pack_icon.png', mime: 'image/png' },
  { file: 'pack_icon.jpg', mime: 'image/jpeg' },
  { file: 'pack_icon.jpeg', mime: 'image/jpeg' },
  { file: 'pack_icon.webp', mime: 'image/webp' },
  { file: 'icon.png', mime: 'image/png' },
];

export function readPackIconDataUrl(dirPath: string): string | undefined {
  for (const candidate of ICON_CANDIDATES) {
    const full = path.join(dirPath, candidate.file);
    try {
      if (!fs.existsSync(full)) continue;
      const stat = fs.statSync(full);
      if (!stat.isFile() || stat.size === 0 || stat.size > 2 * 1024 * 1024) continue;
      const buf = fs.readFileSync(full);
      return `data:${candidate.mime};base64,${buf.toString('base64')}`;
    } catch {
      // ignore unreadable icon
    }
  }
  return undefined;
}

export function sanitizeFolderName(name: string): string {
  const cleaned = name
    .replace(/§[0-9a-z]/gi, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .trim()
    .slice(0, 60);
  return cleaned || 'PEADDED_Pack';
}

export function extractArchiveToFolder(archivePath: string, destDir: string): {
  packName: string;
  fileCount: number;
} {
  const zip = new AdmZip(archivePath);
  const entries = zip.getEntries().filter((e) => !e.isDirectory);

  let prefix = '';
  const manifestEntry = entries.find((e) =>
    e.entryName.replace(/\\/g, '/').endsWith('manifest.json'),
  );
  let packName = path.basename(archivePath, path.extname(archivePath));

  if (manifestEntry) {
    const norm = manifestEntry.entryName.replace(/\\/g, '/');
    const slash = norm.lastIndexOf('/');
    if (slash >= 0) prefix = norm.slice(0, slash + 1);
    try {
      const m = JSON.parse(stripJsonComments(manifestEntry.getData().toString('utf8'))) as {
        header?: { name?: string };
      };
      if (m.header?.name) packName = m.header.name;
    } catch {
      // use file basename
    }
  }

  fs.mkdirSync(destDir, { recursive: true });
  let fileCount = 0;

  for (const entry of entries) {
    let rel = entry.entryName.replace(/\\/g, '/').replace(/^\/+/, '');
    if (prefix && rel.startsWith(prefix)) rel = rel.slice(prefix.length);
    if (!rel || rel.includes('..')) continue;
    const outPath = path.join(destDir, rel);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, entry.getData());
    fileCount++;
  }

  return { packName, fileCount };
}

function scanPackDir(dir: string, packType: 'resource' | 'behavior'): InstalledPackEntry[] {
  if (!fs.existsSync(dir)) return [];
  const results: InstalledPackEntry[] = [];

  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dirPath = path.join(dir, entry.name);
      const manifestPath = path.join(dirPath, 'manifest.json');
      if (!fs.existsSync(manifestPath)) continue;

      let name = entry.name;
      let description = '';
      let version = '1.0.0';
      try {
        const raw = fs.readFileSync(manifestPath, 'utf8');
        const m = JSON.parse(stripJsonComments(raw)) as {
          header?: { name?: string; description?: string; version?: number[] };
        };
        if (m.header?.name) name = m.header.name.replace(/§[0-9a-z]/gi, '');
        if (m.header?.description) description = m.header.description.replace(/§[0-9a-z]/gi, '');
        if (Array.isArray(m.header?.version)) version = m.header.version.join('.');
      } catch {
        // fallback to folder name
      }

      const isNomeDesu =
        fs.existsSync(path.join(dirPath, 'nomedesu_config', 'config.json')) ||
        fs.existsSync(path.join(dirPath, 'nomedesu_ui')) ||
        fs.existsSync(path.join(dirPath, 'betmc_config', 'config.json')) ||
        fs.existsSync(path.join(dirPath, 'betmc_ui'));

      const stat = fs.statSync(dirPath);
      results.push({
        name,
        dirPath,
        description,
        version,
        packType,
        isNomeDesu,
        updatedAt: stat.mtimeMs,
        iconDataUrl: readPackIconDataUrl(dirPath),
      });
    }
  } catch {
    return [];
  }

  return results;
}

export function listInstalledResourcePacks(
  resourcePacksDir: string,
  behaviorPacksDir?: string,
): InstalledPackEntry[] {
  const results: InstalledPackEntry[] = [
    ...scanPackDir(resourcePacksDir, 'resource'),
    ...(behaviorPacksDir ? scanPackDir(behaviorPacksDir, 'behavior') : []),
  ];
  results.sort((a, b) => b.updatedAt - a.updatedAt);
  return results;
}
