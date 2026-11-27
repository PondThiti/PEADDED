import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { app, shell } from 'electron';
import { tr } from '../shared/i18n';
import type {
  AppLanguage,
  McpeMusicReplacement,
  McpeMusicState,
  SaveMcpeTrackPayload,
} from '../shared/types';
import { copyFolderRecursive, decodeDataUrlPng, packageFolderToMcpack } from './nomedesuGenerator';
import { readPackIconDataUrl } from './packInstaller';
import { encodePngRgba } from './pngEncoder';

const PACK_FOLDER_NAME = 'PEADDED_MCPE_Music';

interface PersistedMcpeMusicDb {
  packName: string;
  packDescription?: string;
  headerUuid: string;
  moduleUuid: string;
  hasCustomIcon: boolean;
  hiddenInProjects?: boolean;
  replacements: McpeMusicReplacement[];
  customSoundIds: string[];
}

interface ResetUndoSnapshot {
  id: string;
  replacements: McpeMusicReplacement[];
  audioBuffers: Array<{ relativePath: string; data: Buffer }>;
}

const resetUndoStore = new Map<string, ResetUndoSnapshot>();

function studioRootDir(): string {
  const dir = path.join(app.getPath('userData'), 'mcpe-music-studio');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function packBuildDir(): string {
  const dir = path.join(studioRootDir(), 'pack');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function dbFilePath(): string {
  return path.join(studioRootDir(), 'state.json');
}

function safeAudioSlug(soundId: string): string {
  return soundId.toLowerCase().replace(/[^a-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'track';
}

function renderDefaultMusicIconPng(): Buffer {
  const size = 128;
  const rgba = new Uint8Array(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 46 && dist < 54) {
        rgba[idx] = 59;
        rgba[idx + 1] = 130;
        rgba[idx + 2] = 246;
      } else if (dist <= 46 && dist > 16) {
        const ring = Math.floor(dist) % 6 === 0 ? 18 : 0;
        rgba[idx] = 26 + ring;
        rgba[idx + 1] = 32 + ring;
        rgba[idx + 2] = 44 + ring;
      } else if (dist <= 16 && dist > 6) {
        rgba[idx] = 59;
        rgba[idx + 1] = 130;
        rgba[idx + 2] = 246;
      } else if (dist <= 6) {
        rgba[idx] = 240;
        rgba[idx + 1] = 244;
        rgba[idx + 2] = 250;
      } else {
        rgba[idx] = 17;
        rgba[idx + 1] = 20;
        rgba[idx + 2] = 28;
      }
      rgba[idx + 3] = 255;
    }
  }
  return encodePngRgba(size, size, rgba);
}

function loadDb(): PersistedMcpeMusicDb {
  const file = dbFilePath();
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<PersistedMcpeMusicDb>;
      const packDir = packBuildDir();
      const replacements = Array.isArray(parsed.replacements)
        ? parsed.replacements.filter(
            (r) => r && typeof r.relativePath === 'string' && fs.existsSync(path.join(packDir, r.relativePath)),
          )
        : [];
      return {
        packName: parsed.packName || 'PEADDED MCPE Music Studio',
        packDescription: typeof parsed.packDescription === 'string' ? parsed.packDescription : undefined,
        headerUuid: parsed.headerUuid || crypto.randomUUID(),
        moduleUuid: parsed.moduleUuid || crypto.randomUUID(),
        hasCustomIcon: Boolean(parsed.hasCustomIcon),
        hiddenInProjects: Boolean(parsed.hiddenInProjects),
        replacements,
        customSoundIds: Array.isArray(parsed.customSoundIds)
          ? parsed.customSoundIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          : [],
      };
    } catch {
      // fall back to fresh state
    }
  }
  return {
    packName: 'PEADDED MCPE Music Studio',
    packDescription: undefined,
    headerUuid: crypto.randomUUID(),
    moduleUuid: crypto.randomUUID(),
    hasCustomIcon: false,
    hiddenInProjects: false,
    replacements: [],
    customSoundIds: [],
  };
}

function saveDb(db: PersistedMcpeMusicDb): void {
  fs.mkdirSync(studioRootDir(), { recursive: true });
  fs.writeFileSync(dbFilePath(), JSON.stringify(db, null, 2), 'utf8');
}

function ensureMusicIconFile(dir: string): void {
  const iconPath = path.join(dir, 'pack_icon.png');
  if (!fs.existsSync(iconPath)) {
    fs.writeFileSync(iconPath, renderDefaultMusicIconPng());
  }
}

function rebuildPackMetadata(db: PersistedMcpeMusicDb): void {
  const dir = packBuildDir();
  fs.mkdirSync(dir, { recursive: true });

  const manifest = {
    format_version: 2,
    header: {
      name: db.packName.trim() || 'PEADDED MCPE Music Studio',
      description:
        (db.packDescription && db.packDescription.trim()) ||
        `MCPE Music Replacement Pack (${db.replacements.length} tracks) built with PEADDED v0.3.9`,
      uuid: db.headerUuid,
      version: [1, 0, 0],
      min_engine_version: [1, 17, 0],
    },
    modules: [
      {
        description: 'MCPE in-game music replacement audio',
        type: 'resources',
        uuid: db.moduleUuid,
        version: [1, 0, 0],
      },
    ],
  };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  ensureMusicIconFile(dir);

  const soundDefs: Record<string, unknown> = {};
  for (const item of db.replacements) {
    const cleanName = item.relativePath.replace(/\\/g, '/').replace(/\.ogg$/i, '');
    soundDefs[item.soundId] = {
      category: item.soundCategory,
      sounds: [
        {
          name: cleanName,
          stream: true,
          load_on_low_memory: true,
          volume: Number(Math.max(0, Math.min(1, item.volume)).toFixed(2)),
        },
      ],
    };
  }

  const soundDefsPath = path.join(dir, 'sounds', 'sound_definitions.json');
  fs.mkdirSync(path.dirname(soundDefsPath), { recursive: true });
  fs.writeFileSync(
    soundDefsPath,
    JSON.stringify(
      {
        format_version: '1.14.0',
        sound_definitions: soundDefs,
      },
      null,
      2,
    ),
    'utf8',
  );
}

function getMinecraftMusicPackPath(resourcePacksDir: string): string {
  return path.join(resourcePacksDir, PACK_FOLDER_NAME);
}

export function getMcpeMusicState(resourcePacksDir: string): McpeMusicState {
  const db = loadDb();
  const dir = path.join(studioRootDir(), 'pack');
  if (!db.hiddenInProjects) {
    fs.mkdirSync(dir, { recursive: true });
    ensureMusicIconFile(dir);
  }
  const installedTarget = getMinecraftMusicPackPath(resourcePacksDir);
  const isInstalled = fs.existsSync(path.join(installedTarget, 'manifest.json'));
  return {
    packName: db.packName,
    packDescription: db.packDescription,
    installedPath: isInstalled ? installedTarget : null,
    isInstalledInMinecraft: isInstalled,
    hasCustomIcon: db.hasCustomIcon,
    hiddenInProjects: Boolean(db.hiddenInProjects && !isInstalled && db.replacements.length === 0),
    iconDataUrl: fs.existsSync(dir) ? readPackIconDataUrl(dir) : undefined,
    replacements: db.replacements,
    customSoundIds: db.customSoundIds,
  };
}

export function setMcpeMusicPackInfo(
  packName: string,
  packDescription: string | undefined,
  resourcePacksDir: string,
): McpeMusicState {
  const db = loadDb();
  const cleanName = packName.trim() || 'PEADDED MCPE Music Studio';
  db.packName = cleanName;
  if (packDescription !== undefined) {
    db.packDescription = packDescription.trim() || undefined;
  }
  db.hiddenInProjects = false;
  saveDb(db);
  rebuildPackMetadata(db);

  // Sync updated manifest.json to installed pack in Minecraft if already installed
  const installedTarget = getMinecraftMusicPackPath(resourcePacksDir);
  if (fs.existsSync(path.join(installedTarget, 'manifest.json'))) {
    try {
      fs.copyFileSync(
        path.join(packBuildDir(), 'manifest.json'),
        path.join(installedTarget, 'manifest.json'),
      );
    } catch {
      // ignore
    }
  }
  return getMcpeMusicState(resourcePacksDir);
}

export function setMcpeMusicCustomIcon(
  iconDataUrl: string | null,
  resourcePacksDir: string,
): McpeMusicState {
  const db = loadDb();
  const dir = packBuildDir();
  const iconPath = path.join(dir, 'pack_icon.png');
  const decoded = decodeDataUrlPng(iconDataUrl);

  if (decoded) {
    fs.writeFileSync(iconPath, decoded);
    db.hasCustomIcon = true;
  } else {
    fs.writeFileSync(iconPath, renderDefaultMusicIconPng());
    db.hasCustomIcon = false;
  }
  db.hiddenInProjects = false;

  saveDb(db);
  // Sync updated icon to installed pack in Minecraft if already installed
  const installedTarget = getMinecraftMusicPackPath(resourcePacksDir);
  if (fs.existsSync(path.join(installedTarget, 'manifest.json'))) {
    try {
      fs.copyFileSync(iconPath, path.join(installedTarget, 'pack_icon.png'));
    } catch {
      // ignore
    }
  }
  return getMcpeMusicState(resourcePacksDir);
}

export function saveMcpeMusicTrack(
  payload: SaveMcpeTrackPayload,
  resourcePacksDir: string,
): McpeMusicState {
  const db = loadDb();
  const dir = packBuildDir();
  const relativePath = `sounds/peadded_mcpe_music/${safeAudioSlug(payload.soundId)}.ogg`;
  const fullPath = path.join(dir, relativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, Buffer.from(payload.oggBytes));

  db.replacements = db.replacements.filter((r) => r.soundId !== payload.soundId);
  db.replacements.unshift({
    soundId: payload.soundId,
    title: payload.title,
    soundCategory: payload.soundCategory,
    fileName: payload.fileName,
    relativePath,
    durationSec: payload.durationSec,
    trimStartSec: payload.trimStartSec,
    trimEndSec: payload.trimEndSec,
    volume: payload.volume,
    updatedAt: Date.now(),
  });
  db.hiddenInProjects = false;

  saveDb(db);
  rebuildPackMetadata(db);
  return getMcpeMusicState(resourcePacksDir);
}

export function resetMcpeMusicTrack(soundId: string, resourcePacksDir: string): McpeMusicState {
  const db = loadDb();
  const dir = packBuildDir();
  const target = db.replacements.find((r) => r.soundId === soundId);
  if (target) {
    const fullPath = path.join(dir, target.relativePath);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  }
  db.replacements = db.replacements.filter((r) => r.soundId !== soundId);
  saveDb(db);
  rebuildPackMetadata(db);
  return getMcpeMusicState(resourcePacksDir);
}

export function resetAllMcpeMusic(resourcePacksDir: string): {
  undoId: string | null;
  musicState: McpeMusicState;
} {
  const db = loadDb();
  const dir = packBuildDir();
  let undoId: string | null = null;

  if (db.replacements.length > 0) {
    const audioBuffers: Array<{ relativePath: string; data: Buffer }> = [];
    for (const item of db.replacements) {
      const fullPath = path.join(dir, item.relativePath);
      if (fs.existsSync(fullPath)) {
        audioBuffers.push({
          relativePath: item.relativePath,
          data: fs.readFileSync(fullPath),
        });
        fs.unlinkSync(fullPath);
      }
    }
    undoId = crypto.randomUUID();
    resetUndoStore.set(undoId, {
      id: undoId,
      replacements: db.replacements.map((r) => ({ ...r })),
      audioBuffers,
    });
    if (resetUndoStore.size > 5) {
      const oldest = resetUndoStore.keys().next().value;
      if (oldest) resetUndoStore.delete(oldest);
    }
  }

  db.replacements = [];
  saveDb(db);
  rebuildPackMetadata(db);
  return { undoId, musicState: getMcpeMusicState(resourcePacksDir) };
}

export function undoResetMcpeMusic(
  undoId: string,
  resourcePacksDir: string,
): { restoredCount: number; musicState: McpeMusicState } {
  const snap = resetUndoStore.get(undoId);
  if (!snap) {
    return { restoredCount: 0, musicState: getMcpeMusicState(resourcePacksDir) };
  }

  const db = loadDb();
  const dir = packBuildDir();
  for (const audio of snap.audioBuffers) {
    const fullPath = path.join(dir, audio.relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, audio.data);
  }
  db.replacements = snap.replacements.map((r) => ({ ...r }));
  saveDb(db);
  rebuildPackMetadata(db);
  resetUndoStore.delete(undoId);

  return {
    restoredCount: snap.replacements.length,
    musicState: getMcpeMusicState(resourcePacksDir),
  };
}

export function readMcpeTrackAudio(soundId: string): Uint8Array | null {
  const db = loadDb();
  const target = db.replacements.find((r) => r.soundId === soundId);
  if (!target) return null;
  const fullPath = path.join(packBuildDir(), target.relativePath);
  if (!fs.existsSync(fullPath)) return null;
  return new Uint8Array(fs.readFileSync(fullPath));
}

export function addCustomMcpeSoundId(soundId: string, resourcePacksDir: string): McpeMusicState {
  const clean = soundId.trim();
  const db = loadDb();
  if (clean && !db.customSoundIds.includes(clean)) {
    db.customSoundIds.push(clean);
    saveDb(db);
  }
  return getMcpeMusicState(resourcePacksDir);
}

export function installMcpeMusicPackToMinecraft(
  resourcePacksDir: string,
  lang: AppLanguage = 'th',
): {
  outputPath: string;
  trackCount: number;
  musicState: McpeMusicState;
} {
  const db = loadDb();
  if (db.replacements.length === 0) {
    throw new Error(
      tr(
        lang,
        'ยังไม่มีเพลงที่แทนที่ กรุณาเลือกและบันทึกอย่างน้อย 1 เพลงก่อน',
        'No replaced tracks yet. Please select and save at least 1 track first.',
      ),
    );
  }
  rebuildPackMetadata(db);
  const targetDir = getMinecraftMusicPackPath(resourcePacksDir);
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
  copyFolderRecursive(packBuildDir(), targetDir);
  return {
    outputPath: targetDir,
    trackCount: db.replacements.length,
    musicState: getMcpeMusicState(resourcePacksDir),
  };
}

export function exportMcpeMusicPackToFile(
  outputPath: string,
  resourcePacksDir: string,
  lang: AppLanguage = 'th',
): {
  outputPath: string;
  trackCount: number;
  musicState: McpeMusicState;
} {
  const db = loadDb();
  if (db.replacements.length === 0) {
    throw new Error(
      tr(
        lang,
        'ยังไม่มีเพลงที่แทนที่ กรุณาเลือกและบันทึกอย่างน้อย 1 เพลงก่อน',
        'No replaced tracks yet. Please select and save at least 1 track first.',
      ),
    );
  }
  rebuildPackMetadata(db);
  packageFolderToMcpack(packBuildDir(), outputPath);
  return {
    outputPath,
    trackCount: db.replacements.length,
    musicState: getMcpeMusicState(resourcePacksDir),
  };
}

export function uninstallMcpeMusicPackFromMinecraft(resourcePacksDir: string): {
  removed: boolean;
  musicState: McpeMusicState;
} {
  const targetDir = getMinecraftMusicPackPath(resourcePacksDir);
  let removed = false;
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    removed = true;
  }
  return { removed, musicState: getMcpeMusicState(resourcePacksDir) };
}

export async function deleteMcpeMusicProject(
  resourcePacksDir: string,
  permanent = false,
): Promise<{
  removed: boolean;
  musicState: McpeMusicState;
}> {
  const db = loadDb();

  const installedTarget = getMinecraftMusicPackPath(resourcePacksDir);
  if (fs.existsSync(installedTarget)) {
    const resolvedInstalled = path.resolve(installedTarget);
    if (permanent) {
      fs.rmSync(resolvedInstalled, { recursive: true, force: true });
    } else {
      await shell.trashItem(resolvedInstalled);
    }
  }

  const packDir = path.join(studioRootDir(), 'pack');
  if (fs.existsSync(packDir)) {
    const resolvedPack = path.resolve(packDir);
    if (permanent) {
      fs.rmSync(resolvedPack, { recursive: true, force: true });
    } else {
      await shell.trashItem(resolvedPack);
    }
  }

  db.replacements = [];
  db.customSoundIds = [];
  db.hasCustomIcon = false;
  db.hiddenInProjects = true;
  resetUndoStore.clear();
  saveDb(db);

  return { removed: true, musicState: getMcpeMusicState(resourcePacksDir) };
}
