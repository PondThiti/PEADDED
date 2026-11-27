import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import {
  applyAiFileEditsToFolder,
  collectWorkspaceContext,
  createAIProvider,
  executeAddonInspectRequests,
  extractMentionedRelPathsFromText,
  getPeaddedSystemPrompt,
  isWritableDirectory,
  parseAddonInspectRequests,
  parseProposedFileEdits,
  undoAiFileEditsById,
} from '../ai_providers';
import { applyAutoFixesToFolder, scanPackTarget, undoAutoFixesById } from '../error_checker';
import { tr } from '../shared/i18n';
import type {
  AIChatSendPayload,
  AIFileEditAction,
  AIProviderConfigPatch,
  AIProviderId,
  AppLanguage,
  AppSettings,
  ChatAttachment,
  ExportGuiPayload,
  GuiConfig,
  GuiMediaPayload,
  MusicSlotId,
  ProjectRecord,
  SaveMcpeTrackPayload,
  SaveMusicPayload,
} from '../shared/types';
import {
  addCustomMcpeSoundId,
  deleteMcpeMusicProject,
  exportMcpeMusicPackToFile,
  getMcpeMusicState,
  installMcpeMusicPackToMinecraft,
  readMcpeTrackAudio,
  resetAllMcpeMusic,
  resetMcpeMusicTrack,
  saveMcpeMusicTrack,
  setMcpeMusicCustomIcon,
  setMcpeMusicPackInfo,
  uninstallMcpeMusicPackFromMinecraft,
  undoResetMcpeMusic,
} from './mcpeMusicStore';
import {
  buildSoundDefinitionsObject,
  copyFolderRecursive,
  decodeDataUrlPng,
  DEFAULT_GUI_CONFIG,
  loadNomeDesuProjectMedia,
  packageFolderToMcpack,
  renderPackIconPng,
  writeNomeDesuProjectFiles,
} from './nomedesuGenerator';
import { resolveActiveProfile } from './minecraftPaths';
import {
  readVanillaDiscTextures,
  readVanillaMusicAudio,
  readVanillaMusicTracksForSoundId,
} from './brarchiveReader';
import { getVanillaGameDataSnapshot, readVanillaUiFileContent } from './vanillaUiExtractor';
import {
  enableMinecraftContentLog,
  getMinecraftContentLogStatus,
  readAndParseContentLogFile,
} from './contentLogReader';
import {
  extractArchiveToFolder,
  listInstalledResourcePacks,
  sanitizeFolderName,
} from './packInstaller';
import {
  buildAppStateSnapshot,
  clearActivities,
  findProject,
  getDecryptedApiKey,
  getProjectsRootDir,
  getSettings,
  incrementStat,
  markAllNotificationsRead,
  patchAIConfig,
  patchSettings,
  pushActivity,
  pushNotification,
  removeProject,
  upsertProject,
} from './projectStore';

const SUPPORTED_ARG_EXTS = new Set(['.mcpack', '.zip']);

let mainWindow: BrowserWindow | null = null;
let pendingExternalFiles: string[] = [];

function currentLang(): AppLanguage {
  return getSettings().language || 'th';
}

function extractSupportedFilesFromArgv(argv: string[]): string[] {
  const found: string[] = [];
  for (const arg of argv) {
    if (!arg || arg.startsWith('-')) continue;
    const ext = path.extname(arg).toLowerCase();
    if (!SUPPORTED_ARG_EXTS.has(ext)) continue;
    try {
      if (fs.existsSync(arg) && fs.statSync(arg).isFile()) {
        found.push(path.resolve(arg));
      }
    } catch {
      // ignore invalid path
    }
  }
  return Array.from(new Set(found));
}

function getIconPath(): string {
  const candidates = [
    path.join(process.resourcesPath, 'icon.png'),
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(app.getAppPath(), 'build', 'icon.png'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function getRuntimeProvider(providerId?: AIProviderId) {
  const settings = getSettings();
  const id = providerId || settings.ai.activeProvider;
  const lang = settings.language || 'th';
  return createAIProvider(id, {
    api: {
      baseUrl: settings.ai.api.baseUrl,
      model: settings.ai.api.model,
      effort: settings.ai.api.effort || '',
      apiKey: getDecryptedApiKey(),
      lang,
    },
    antigravity: {
      binaryPath: settings.ai.antigravity.binaryPath,
      model: settings.ai.antigravity.model,
      effort: settings.ai.antigravity.effort || '',
      lang,
    },
  });
}

function saveOrCreateGuiProject(
  projectId: string | undefined,
  config: GuiConfig,
  media?: GuiMediaPayload,
): { project: ProjectRecord; fileCount: number } {
  const now = Date.now();
  const existing = projectId ? findProject(projectId) : undefined;
  const id = existing?.id || crypto.randomUUID();
  const safeName = sanitizeFolderName(config.packName);
  const dirPath =
    existing?.dirPath || path.join(getProjectsRootDir(), `${safeName}_${id.slice(0, 6)}`);
  const tracks = existing?.tracks || [];

  const normalizedConfig: GuiConfig = {
    ...config,
    hasCustomPackIcon:
      media?.packIconDataUrl === null
        ? false
        : media?.packIconDataUrl
          ? true
          : config.hasCustomPackIcon,
  };

  const { fileCount } = writeNomeDesuProjectFiles(dirPath, normalizedConfig, tracks, undefined, media);
  const report = scanPackTarget(dirPath, normalizedConfig.packName, currentLang());
  const errCount = report.issues.filter((i) => i.severity === 'error').length;
  const warnCount = report.issues.filter((i) => i.severity === 'warning').length;

  const record: ProjectRecord = {
    id,
    name: normalizedConfig.packName.trim() || safeName,
    dirPath,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    guiConfig: normalizedConfig,
    musicChoice: existing?.musicChoice || 'pending',
    tracks,
    lastExportPath: existing?.lastExportPath,
    lastErrorCount: errCount,
    lastWarningCount: warnCount,
  };

  const saved = upsertProject(record, !existing);
  return { project: saved, fileCount };
}

function createWindow(): void {
  const settings = getSettings();
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1020,
    minHeight: 660,
    frame: false,
    title: 'PEADDED v0.3.9',
    backgroundColor: settings.theme === 'light' ? '#f5f6f8' : '#0e1014',
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingExternalFiles.length > 0 && mainWindow) {
      mainWindow.webContents.send('app:externalFiles', pendingExternalFiles);
      pendingExternalFiles = [];
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('window:close', () => mainWindow?.close());

  ipcMain.handle('app:state', () => buildAppStateSnapshot());

  ipcMain.handle('settings:update', (_e, patch: Partial<Omit<AppSettings, 'ai'>>) => {
    patchSettings(patch);
    return buildAppStateSnapshot();
  });

  ipcMain.handle('settings:updateAI', (_e, patch: AIProviderConfigPatch) => {
    patchAIConfig(patch);
    return buildAppStateSnapshot();
  });

  ipcMain.handle('notifications:readAll', () => {
    markAllNotificationsRead();
    return buildAppStateSnapshot();
  });

  ipcMain.handle('activities:clear', () => {
    clearActivities();
    return buildAppStateSnapshot();
  });

  // GUI Creator
  ipcMain.handle(
    'gui:save',
    (_e, projectId: string | undefined, config: GuiConfig, media?: GuiMediaPayload) => {
      const lang = currentLang();
      const { project, fileCount } = saveOrCreateGuiProject(projectId, config, media);
      pushActivity({
        title: tr(lang, `บันทึก GUI: ${project.name}`, `Saved GUI: ${project.name}`),
        detail: tr(
          lang,
          `สร้าง/อัปเดตไฟล์ GrangGlamTud Studio ${fileCount} ไฟล์`,
          `Generated/updated ${fileCount} GrangGlamTud Studio files`,
        ),
        mode: 'gui_creator',
        aiTag: 'Local',
      });
      pushNotification({
        title: tr(lang, 'บันทึกโปรเจกต์ GUI แล้ว', 'GUI project saved'),
        body: tr(lang, `${project.name} (${fileCount} ไฟล์)`, `${project.name} (${fileCount} files)`),
        level: 'success',
      });
      return { project, state: buildAppStateSnapshot() };
    },
  );

  ipcMain.handle('gui:loadMedia', (_e, projectId: string) => {
    const project = findProject(projectId);
    if (!project) {
      return { bgFramesDataUrls: [], animOverlayFramesDataUrls: [] };
    }
    return loadNomeDesuProjectMedia(project.dirPath, project.guiConfig);
  });

  ipcMain.handle('gui:export', async (_e, payload: ExportGuiPayload) => {
    const lang = currentLang();
    if (!mainWindow) throw new Error(tr(lang, 'หน้าต่างหลักไม่พร้อมใช้งาน', 'Main window unavailable'));
    const { project } = saveOrCreateGuiProject(payload.projectId, payload.config, payload.media);
    const safeName = sanitizeFolderName(project.name);

    if (payload.format === 'install_minecraft') {
      const { resourcePacksDir } = resolveActiveProfile(getSettings());
      const targetDir = path.join(resourcePacksDir, safeName);
      if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
      const fileCount = copyFolderRecursive(project.dirPath, targetDir);
      project.lastExportPath = targetDir;
      project.updatedAt = Date.now();
      upsertProject(project);
      pushActivity({
        title: tr(lang, `ติดตั้งเข้า Minecraft: ${project.name}`, `Installed to Minecraft: ${project.name}`),
        detail: targetDir,
        mode: 'gui_creator',
        aiTag: 'Local',
      });
      pushNotification({
        title: tr(lang, 'ติดตั้งแพ็กลง Minecraft แล้ว', 'Installed pack to Minecraft'),
        body: tr(lang, `${project.name} พร้อมใช้งานในเกม`, `${project.name} is ready in-game`),
        level: 'success',
      });
      return {
        result: { project, outputPath: targetDir, fileCount, bytesWritten: 0 },
        state: buildAppStateSnapshot(),
      };
    }

    if (payload.format === 'folder') {
      const picked = await dialog.showOpenDialog(mainWindow, {
        title: tr(lang, 'เลือกโฟลเดอร์ปลายทางสำหรับส่งออก GUI', 'Select export folder for GUI pack'),
        properties: ['openDirectory', 'createDirectory'],
      });
      if (picked.canceled || !picked.filePaths[0]) {
        throw new Error(tr(lang, 'ยกเลิกการส่งออก', 'Export canceled'));
      }
      const destDir = path.join(picked.filePaths[0], safeName);
      const fileCount = copyFolderRecursive(project.dirPath, destDir);
      project.lastExportPath = destDir;
      project.updatedAt = Date.now();
      upsertProject(project);
      pushActivity({
        title: tr(lang, `ส่งออกโฟลเดอร์: ${project.name}`, `Exported folder: ${project.name}`),
        detail: destDir,
        mode: 'gui_creator',
        aiTag: 'Local',
      });
      return {
        result: { project, outputPath: destDir, fileCount, bytesWritten: 0 },
        state: buildAppStateSnapshot(),
      };
    }

    const saveRes = await dialog.showSaveDialog(mainWindow, {
      title: tr(lang, 'บันทึกไฟล์ .mcpack', 'Save .mcpack file'),
      defaultPath: path.join(app.getPath('desktop'), `${safeName}.mcpack`),
      filters: [{ name: 'Minecraft Pack (.mcpack)', extensions: ['mcpack'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) {
      throw new Error(tr(lang, 'ยกเลิกการส่งออก', 'Export canceled'));
    }

    const packed = packageFolderToMcpack(project.dirPath, saveRes.filePath);
    project.lastExportPath = saveRes.filePath;
    project.updatedAt = Date.now();
    upsertProject(project);
    pushActivity({
      title: tr(lang, `ส่งออก .mcpack: ${project.name}`, `Exported .mcpack: ${project.name}`),
      detail: tr(
        lang,
        `${path.basename(saveRes.filePath)} (${packed.entryCount} ไฟล์)`,
        `${path.basename(saveRes.filePath)} (${packed.entryCount} files)`,
      ),
      mode: 'gui_creator',
      aiTag: 'Local',
    });
    pushNotification({
      title: tr(lang, 'ส่งออก .mcpack สำเร็จ', '.mcpack exported'),
      body: saveRes.filePath,
      level: 'success',
    });
    return {
      result: {
        project,
        outputPath: saveRes.filePath,
        fileCount: packed.entryCount,
        bytesWritten: packed.totalBytes,
      },
      state: buildAppStateSnapshot(),
    };
  });

  ipcMain.handle('projects:setIcon', (_e, projectId: string, iconDataUrl: string | null) => {
    const lang = currentLang();
    const project = findProject(projectId);
    if (!project) throw new Error(tr(lang, 'ไม่พบโปรเจกต์ที่เลือก', 'Selected project not found'));

    const iconPath = path.join(project.dirPath, 'pack_icon.png');
    const decoded = decodeDataUrlPng(iconDataUrl);
    if (decoded) {
      fs.writeFileSync(iconPath, decoded);
      project.guiConfig = { ...project.guiConfig, hasCustomPackIcon: true };
    } else {
      fs.writeFileSync(iconPath, renderPackIconPng(project.guiConfig.accentHex));
      project.guiConfig = { ...project.guiConfig, hasCustomPackIcon: false };
    }
    project.updatedAt = Date.now();
    upsertProject(project);
    pushActivity({
      title: tr(
        lang,
        decoded ? `อัปเดตรูปโปรเจกต์: ${project.name}` : `รีเซ็ตรูปโปรเจกต์: ${project.name}`,
        decoded ? `Updated project image: ${project.name}` : `Reset project image: ${project.name}`,
      ),
      detail: 'pack_icon.png',
      mode: 'projects',
      aiTag: 'Local',
    });
    return buildAppStateSnapshot();
  });

  ipcMain.handle('projects:delete', async (_e, projectId: string, permanent = false) => {
    const lang = currentLang();
    const target = findProject(projectId);
    const isPermanent = Boolean(permanent);
    await removeProject(projectId, isPermanent);
    if (target) {
      pushActivity({
        title: tr(lang, `ลบโปรเจกต์: ${target.name}`, `Deleted project: ${target.name}`),
        detail: isPermanent
          ? tr(lang, 'ลบโฟลเดอร์โปรเจกต์ถาวรออกจากเครื่อง', 'Permanently deleted project folder')
          : tr(lang, 'ย้ายโฟลเดอร์โปรเจกต์ไปที่ถังขยะ (กู้คืนได้)', 'Moved project folder to Recycle Bin'),
        mode: 'projects',
        aiTag: 'Local',
      });
    }
    return buildAppStateSnapshot();
  });

  ipcMain.handle(
    'projects:deleteInstalledPack',
    async (_e, dirPath: string, permanent = false) => {
      const lang = currentLang();
      const { resourcePacksDir, behaviorPacksDir } = resolveActiveProfile(getSettings());
      const resolvedTarget = path.resolve(dirPath || '');
      const parentDir = path.dirname(resolvedTarget);
      const allowedParents = [resourcePacksDir, behaviorPacksDir]
        .filter(Boolean)
        .map((d) => path.resolve(d));

      const isAllowedParent = allowedParents.some((allowed) =>
        process.platform === 'win32'
          ? parentDir.toLowerCase() === allowed.toLowerCase()
          : parentDir === allowed,
      );

      if (
        !dirPath ||
        !isAllowedParent ||
        !fs.existsSync(resolvedTarget) ||
        !fs.statSync(resolvedTarget).isDirectory() ||
        !fs.existsSync(path.join(resolvedTarget, 'manifest.json'))
      ) {
        throw new Error(
          tr(
            lang,
            'ไม่พบโฟลเดอร์ Addon ในโฟลเดอร์ Minecraft หรือพาธไม่ถูกต้อง',
            'Addon folder not found inside the active Minecraft packs directory.',
          ),
        );
      }

      let packName = path.basename(resolvedTarget);
      try {
        const raw = fs.readFileSync(path.join(resolvedTarget, 'manifest.json'), 'utf8');
        const parsed = JSON.parse(raw.replace(/\/\/[^\r\n]*/g, '')) as {
          header?: { name?: string };
        };
        if (parsed.header?.name) {
          packName = parsed.header.name.replace(/§[0-9a-z]/gi, '').trim() || packName;
        }
      } catch {
        // fallback to folder name
      }

      const isPermanent = Boolean(permanent);
      if (isPermanent) {
        fs.rmSync(resolvedTarget, { recursive: true, force: true });
      } else {
        await shell.trashItem(resolvedTarget);
      }

      pushActivity({
        title: tr(lang, `ลบ Addon: ${packName}`, `Deleted Addon: ${packName}`),
        detail: isPermanent
          ? tr(lang, 'ลบถาวรออกจากโฟลเดอร์ Minecraft', 'Permanently deleted from Minecraft folder')
          : tr(lang, 'ย้ายออกจาก Minecraft ไปยังถังขยะ (กู้คืนได้)', 'Moved from Minecraft to Recycle Bin'),
        mode: 'projects',
        aiTag: 'Local',
      });

      return { deleted: true, state: buildAppStateSnapshot() };
    },
  );

  ipcMain.handle('projects:import', async () => {
    const lang = currentLang();
    if (!mainWindow) return { project: null, state: buildAppStateSnapshot() };
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: tr(lang, 'นำเข้าแพ็ก (.mcpack / .zip)', 'Import Pack (.mcpack / .zip)'),
      properties: ['openFile'],
      filters: [{ name: 'Minecraft Resource Pack', extensions: ['mcpack', 'zip'] }],
    });
    if (picked.canceled || !picked.filePaths[0]) {
      return { project: null, state: buildAppStateSnapshot() };
    }

    const srcFile = picked.filePaths[0];
    const id = crypto.randomUUID();
    const baseName = sanitizeFolderName(path.basename(srcFile, path.extname(srcFile)));
    const destDir = path.join(getProjectsRootDir(), `${baseName}_${id.slice(0, 6)}`);
    const extracted = extractArchiveToFolder(srcFile, destDir);
    const report = scanPackTarget(destDir, extracted.packName, lang);
    const hasIcon = fs.existsSync(path.join(destDir, 'pack_icon.png'));

    const project: ProjectRecord = {
      id,
      name: extracted.packName,
      dirPath: destDir,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      guiConfig: {
        ...DEFAULT_GUI_CONFIG,
        packName: extracted.packName,
        hasCustomPackIcon: hasIcon,
      },
      musicChoice: 'pending',
      tracks: [],
      lastErrorCount: report.issues.filter((i) => i.severity === 'error').length,
      lastWarningCount: report.issues.filter((i) => i.severity === 'warning').length,
    };

    const saved = upsertProject(project, false);
    pushActivity({
      title: tr(lang, `นำเข้าแพ็ก: ${saved.name}`, `Imported pack: ${saved.name}`),
      detail: tr(
        lang,
        `แตกไฟล์ ${extracted.fileCount} ไฟล์เข้าโปรเจกต์`,
        `Extracted ${extracted.fileCount} files into project`,
      ),
      mode: 'projects',
      aiTag: 'Local',
    });
    return { project: saved, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('projects:installMcpack', async (_e, externalPath?: string) => {
    const lang = currentLang();
    let filePath = externalPath;
    if (!filePath && mainWindow) {
      const picked = await dialog.showOpenDialog(mainWindow, {
        title: tr(
          lang,
          'เลือกไฟล์ .mcpack หรือ .zip เพื่อติดตั้งเข้า Minecraft',
          'Choose .mcpack or .zip to install into Minecraft',
        ),
        properties: ['openFile'],
        filters: [{ name: 'Minecraft Pack', extensions: ['mcpack', 'zip'] }],
      });
      if (picked.canceled || !picked.filePaths[0]) {
        return { installedPath: null, state: buildAppStateSnapshot() };
      }
      filePath = picked.filePaths[0];
    }
    if (!filePath || !fs.existsSync(filePath)) {
      return { installedPath: null, state: buildAppStateSnapshot() };
    }

    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const tempBase = sanitizeFolderName(path.basename(filePath, path.extname(filePath)));
    const destDir = path.join(resourcePacksDir, tempBase);
    if (fs.existsSync(destDir)) {
      fs.rmSync(destDir, { recursive: true, force: true });
    }
    const { packName } = extractArchiveToFolder(filePath, destDir);
    pushActivity({
      title: tr(lang, `ติดตั้งแพ็ก: ${packName}`, `Installed pack: ${packName}`),
      detail: destDir,
      mode: 'projects',
      aiTag: 'Local',
    });
    pushNotification({
      title: tr(lang, 'ติดตั้งแพ็กสำเร็จ', 'Pack installed'),
      body: tr(lang, `${packName} ถูกติดตั้งใน Minecraft แล้ว`, `${packName} installed to Minecraft`),
      level: 'success',
    });
    return { installedPath: destDir, packName, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('projects:installedPacks', () => {
    const { resourcePacksDir, behaviorPacksDir } = resolveActiveProfile(getSettings());
    return listInstalledResourcePacks(resourcePacksDir, behaviorPacksDir);
  });

  // Music Editor
  ipcMain.handle('music:setChoice', (_e, projectId: string, choice: 'replace' | 'keep') => {
    const lang = currentLang();
    const project = findProject(projectId);
    if (!project) throw new Error(tr(lang, 'ไม่พบโปรเจกต์ที่เลือก', 'Selected project not found'));
    project.musicChoice = choice;
    project.updatedAt = Date.now();
    upsertProject(project);
    pushActivity({
      title:
        choice === 'keep'
          ? tr(lang, `คงเพลงเดิม: ${project.name}`, `Kept original music: ${project.name}`)
          : tr(lang, `เริ่มแก้เพลง: ${project.name}`, `Editing music: ${project.name}`),
      detail:
        choice === 'keep'
          ? tr(lang, 'ข้ามการเปลี่ยนเพลงและใช้เพลงเดิมของ GUI', 'Skipped replacement and kept existing GUI music')
          : tr(lang, 'เข้าสู่ตัวแก้ไขเพลง', 'Opened music editor'),
      mode: 'music_editor',
      aiTag: 'Local',
    });
    return buildAppStateSnapshot();
  });

  ipcMain.handle('music:pickAudio', async () => {
    const lang = currentLang();
    if (!mainWindow) return null;
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: tr(lang, 'เลือกไฟล์เพลง (.mp3, .ogg, .wav)', 'Select Audio File (.mp3, .ogg, .wav)'),
      properties: ['openFile'],
      filters: [{ name: tr(lang, 'ไฟล์เสียง', 'Audio Files'), extensions: ['mp3', 'ogg', 'wav'] }],
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    const filePath = picked.filePaths[0];
    const buf = fs.readFileSync(filePath);
    return {
      path: filePath,
      name: path.basename(filePath),
      size: buf.length,
      bytes: new Uint8Array(buf),
    };
  });

  ipcMain.handle('music:save', (_e, payload: SaveMusicPayload) => {
    const lang = currentLang();
    const project = findProject(payload.projectId);
    if (!project) throw new Error(tr(lang, 'ไม่พบโปรเจกต์ที่เลือก', 'Selected project not found'));

    const slotFileMap: Record<MusicSlotId, string> = {
      'custom.music.0': 'sounds/nomedesu_music/nomedesu_music_0.ogg',
      'custom.music.1': 'sounds/nomedesu_music/nomedesu_music_1.ogg',
      'custom.music.2': 'sounds/nomedesu_music/nomedesu_music_2.ogg',
      'custom.music.3': 'sounds/nomedesu_music/nomedesu_music_3.ogg',
      'music.menu': 'sounds/music/menu/menu_custom.ogg',
      'music.game': 'sounds/music/game/game_custom.ogg',
    };

    const targetSlots: MusicSlotId[] = Array.from(
      new Set(
        payload.slots && payload.slots.length > 0
          ? payload.slots.filter((s): s is MusicSlotId => s in slotFileMap)
          : [payload.slot],
      ),
    );
    if (targetSlots.length === 0) {
      targetSlots.push(payload.slot);
    }

    // If user moved an edited track to other slot(s) and old slot is no longer selected, clean up its audio file
    if (payload.previousSlot && !targetSlots.includes(payload.previousSlot)) {
      const prevTrack = project.tracks.find((t) => t.slot === payload.previousSlot);
      if (prevTrack) {
        const prevFull = path.join(project.dirPath, prevTrack.relativePath);
        if (fs.existsSync(prevFull)) {
          try {
            fs.unlinkSync(prevFull);
          } catch {
            // ignore
          }
        }
      }
    }

    const audioBuf = Buffer.from(payload.oggBytes);
    const targetSet = new Set<MusicSlotId>(targetSlots);
    const nowTs = Date.now();

    const nextTracks = project.tracks.filter(
      (t) => !targetSet.has(t.slot) && (!payload.previousSlot || t.slot !== payload.previousSlot),
    );

    for (const targetSlot of targetSlots) {
      const existingSameSlot = project.tracks.find((t) => t.slot === targetSlot);
      const relativePath = slotFileMap[targetSlot];
      if (existingSameSlot && existingSameSlot.relativePath !== relativePath) {
        const oldFull = path.join(project.dirPath, existingSameSlot.relativePath);
        if (fs.existsSync(oldFull)) {
          try {
            fs.unlinkSync(oldFull);
          } catch {
            // ignore
          }
        }
      }

      const fullAudioPath = path.join(project.dirPath, relativePath);
      fs.mkdirSync(path.dirname(fullAudioPath), { recursive: true });
      fs.writeFileSync(fullAudioPath, audioBuf);

      nextTracks.push({
        slot: targetSlot,
        fileName: payload.fileName,
        relativePath,
        durationSec: payload.durationSec,
        trimStartSec: payload.trimStartSec,
        trimEndSec: payload.trimEndSec,
        loop: payload.loop,
        volume: payload.volume,
        updatedAt: nowTs,
      });
    }

    project.tracks = nextTracks;
    project.musicChoice = 'replace';
    project.updatedAt = nowTs;

    const soundDefsPath = path.join(project.dirPath, 'sounds/sound_definitions.json');
    fs.mkdirSync(path.dirname(soundDefsPath), { recursive: true });
    fs.writeFileSync(
      soundDefsPath,
      JSON.stringify(buildSoundDefinitionsObject(project.tracks), null, 2),
      'utf8',
    );

    const saved = upsertProject(project);
    incrementStat('musicEditedCount', targetSlots.length);
    const slotLabel =
      targetSlots.length === 1
        ? targetSlots[0]
        : `${targetSlots.length} ${tr(lang, 'ช่อง', 'slots')} (${targetSlots.slice(0, 2).join(', ')}${targetSlots.length > 2 ? ', ...' : ''})`;
    pushActivity({
      title: tr(lang, `บันทึกเพลง: ${payload.fileName}`, `Saved track: ${payload.fileName}`),
      detail: tr(
        lang,
        `ช่อง ${slotLabel} ในโปรเจกต์ ${project.name}`,
        `Slot ${slotLabel} in ${project.name}`,
      ),
      mode: 'music_editor',
      aiTag: 'Local',
    });
    pushNotification({
      title: tr(lang, 'อัปเดตเพลงในโปรเจกต์แล้ว', 'Project track updated'),
      body: `${payload.fileName} -> ${slotLabel}`,
      level: 'success',
    });

    return { project: saved, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('music:readAudio', (_e, projectId: string, slot: MusicSlotId) => {
    const project = findProject(projectId);
    if (!project) return null;
    const target = project.tracks.find((t) => t.slot === slot);
    if (!target) return null;
    const fullPath = path.join(project.dirPath, target.relativePath);
    if (!fs.existsSync(fullPath)) return null;
    try {
      return new Uint8Array(fs.readFileSync(fullPath));
    } catch {
      return null;
    }
  });

  ipcMain.handle('music:remove', (_e, projectId: string, slot: MusicSlotId) => {
    const project = findProject(projectId);
    if (!project) return buildAppStateSnapshot();

    const target = project.tracks.find((t) => t.slot === slot);
    if (target) {
      const fullPath = path.join(project.dirPath, target.relativePath);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
    project.tracks = project.tracks.filter((t) => t.slot !== slot);
    project.updatedAt = Date.now();

    const soundDefsPath = path.join(project.dirPath, 'sounds/sound_definitions.json');
    if (project.tracks.length > 0) {
      fs.writeFileSync(
        soundDefsPath,
        JSON.stringify(buildSoundDefinitionsObject(project.tracks), null, 2),
        'utf8',
      );
    } else if (fs.existsSync(soundDefsPath)) {
      fs.unlinkSync(soundDefsPath);
    }

    upsertProject(project);
    return buildAppStateSnapshot();
  });

  // MCPE In-Game Music Studio
  ipcMain.handle('mcpeMusic:state', () => {
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    return getMcpeMusicState(resourcePacksDir);
  });

  ipcMain.handle('mcpeMusic:discTextures', () => {
    return readVanillaDiscTextures();
  });

  ipcMain.handle(
    'mcpeMusic:setPackInfo',
    (_e, packName: string, packDescription?: string) => {
      const lang = currentLang();
      const { resourcePacksDir } = resolveActiveProfile(getSettings());
      const musicState = setMcpeMusicPackInfo(packName, packDescription, resourcePacksDir);
      pushActivity({
        title: tr(lang, `เปลี่ยนชื่อแพ็กเพลง: ${musicState.packName}`, `Renamed music pack: ${musicState.packName}`),
        detail: 'manifest.json',
        mode: 'mcpe_music',
        aiTag: 'Local',
      });
      return { musicState, state: buildAppStateSnapshot() };
    },
  );

  ipcMain.handle('mcpeMusic:vanillaTracks', (_e, soundId: string) => {
    return readVanillaMusicTracksForSoundId(soundId);
  });

  ipcMain.handle('mcpeMusic:readVanillaAudio', (_e, soundPath: string) => {
    return readVanillaMusicAudio(soundPath);
  });

  // Vanilla Game Data (Settings + All Game UI Templates)
  ipcMain.handle('game:vanillaData', () => {
    return getVanillaGameDataSnapshot();
  });

  ipcMain.handle('game:readVanillaUi', (_e, relPath: string) => {
    return readVanillaUiFileContent(relPath);
  });

  ipcMain.handle('mcpeMusic:setIcon', (_e, iconDataUrl: string | null) => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const musicState = setMcpeMusicCustomIcon(iconDataUrl, resourcePacksDir);
    pushActivity({
      title: tr(
        lang,
        iconDataUrl ? 'อัปเดตรูปโปรเจกต์เพลง MCPE' : 'รีเซ็ตรูปโปรเจกต์เพลง MCPE',
        iconDataUrl ? 'Updated MCPE Music pack image' : 'Reset MCPE Music pack image',
      ),
      detail: 'pack_icon.png',
      mode: 'mcpe_music',
      aiTag: 'Local',
    });
    return { musicState, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('mcpeMusic:saveTrack', (_e, payload: SaveMcpeTrackPayload) => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const musicState = saveMcpeMusicTrack(payload, resourcePacksDir);
    incrementStat('musicEditedCount', 1);
    pushActivity({
      title: tr(lang, `แทนที่เพลงในเกม: ${payload.title}`, `Replaced in-game track: ${payload.title}`),
      detail: `${payload.soundId} ← ${payload.fileName}`,
      mode: 'mcpe_music',
      aiTag: 'Local',
    });
    return { musicState, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('mcpeMusic:resetTrack', (_e, soundId: string) => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const musicState = resetMcpeMusicTrack(soundId, resourcePacksDir);
    pushActivity({
      title: tr(lang, `รีเซ็ตเพลงในเกม: ${soundId}`, `Reset track: ${soundId}`),
      detail: tr(lang, 'กลับไปใช้เพลงเดิมของ Minecraft', 'Restored default Minecraft audio'),
      mode: 'mcpe_music',
      aiTag: 'Local',
    });
    return { musicState, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('mcpeMusic:resetAll', () => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const { undoId, musicState } = resetAllMcpeMusic(resourcePacksDir);
    pushActivity({
      title: tr(lang, 'รีเซ็ตเพลง MCPE ทั้งหมด', 'Reset all MCPE tracks'),
      detail: tr(lang, 'ล้างรายการแทนที่กลับเป็นค่าเดิม (สามารถ Undo ได้)', 'Cleared all replacements (Undo available)'),
      mode: 'mcpe_music',
      aiTag: 'Local',
    });
    return { undoId, musicState, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('mcpeMusic:undoReset', (_e, undoId: string) => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const { restoredCount, musicState } = undoResetMcpeMusic(undoId, resourcePacksDir);
    if (restoredCount > 0) {
      pushActivity({
        title: tr(lang, `กู้คืนเพลง MCPE (${restoredCount} เพลง)`, `Restored MCPE tracks (${restoredCount})`),
        detail: tr(lang, 'ย้อนกลับจากการ Reset ทั้งหมด', 'Undid Reset All'),
        mode: 'mcpe_music',
        aiTag: 'Local',
      });
    }
    return { restoredCount, musicState, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('mcpeMusic:readAudio', (_e, soundId: string) => {
    return readMcpeTrackAudio(soundId);
  });

  ipcMain.handle('mcpeMusic:addCustomId', (_e, soundId: string) => {
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    return addCustomMcpeSoundId(soundId, resourcePacksDir);
  });

  ipcMain.handle('mcpeMusic:export', async (_e, format: 'mcpack' | 'install_minecraft') => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    if (format === 'install_minecraft') {
      const res = installMcpeMusicPackToMinecraft(resourcePacksDir, lang);
      pushActivity({
        title: tr(
          lang,
          `ติดตั้งแพ็กเพลง MCPE (${res.trackCount} เพลง)`,
          `Installed MCPE Music pack (${res.trackCount} tracks)`,
        ),
        detail: res.outputPath,
        mode: 'mcpe_music',
        aiTag: 'Local',
      });
      pushNotification({
        title: tr(lang, 'ติดตั้งแพ็กเพลงลง Minecraft แล้ว', 'MCPE music pack installed'),
        body: tr(
          lang,
          `เปิดใช้ "${res.musicState.packName}" ใน Global Resources (${res.trackCount} เพลง)`,
          `Enable "${res.musicState.packName}" in Global Resources (${res.trackCount} tracks)`,
        ),
        level: 'success',
      });
      return { ...res, state: buildAppStateSnapshot() };
    }

    if (!mainWindow) throw new Error(tr(lang, 'หน้าต่างหลักไม่พร้อมใช้งาน', 'Main window unavailable'));
    const curMusicState = getMcpeMusicState(resourcePacksDir);
    const safeExportName = sanitizeFolderName(curMusicState.packName || 'PEADDED_MCPE_Music');
    const saveRes = await dialog.showSaveDialog(mainWindow, {
      title: tr(lang, 'ส่งออกแพ็กเพลง MCPE (.mcpack)', 'Export MCPE Music Pack (.mcpack)'),
      defaultPath: path.join(app.getPath('desktop'), `${safeExportName}.mcpack`),
      filters: [{ name: 'Minecraft Pack (.mcpack)', extensions: ['mcpack'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) {
      throw new Error(tr(lang, 'ยกเลิกการส่งออก', 'Export canceled'));
    }
    const res = exportMcpeMusicPackToFile(saveRes.filePath, resourcePacksDir, lang);
    pushActivity({
      title: tr(
        lang,
        `ส่งออก .mcpack เพลง MCPE (${res.trackCount} เพลง)`,
        `Exported MCPE Music .mcpack (${res.trackCount} tracks)`,
      ),
      detail: path.basename(saveRes.filePath),
      mode: 'mcpe_music',
      aiTag: 'Local',
    });
    return { ...res, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('mcpeMusic:uninstall', () => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const res = uninstallMcpeMusicPackFromMinecraft(resourcePacksDir);
    if (res.removed) {
      pushActivity({
        title: tr(lang, 'ถอดแพ็กเพลง MCPE ออกจากเกม', 'Removed MCPE Music pack from game'),
        detail: tr(lang, 'Minecraft กลับไปใช้เพลงเดิมทั้งหมด', 'Restored all default Minecraft music'),
        mode: 'mcpe_music',
        aiTag: 'Local',
      });
    }
    return { ...res, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('mcpeMusic:deleteProject', async (_e, permanent = false) => {
    const lang = currentLang();
    const { resourcePacksDir } = resolveActiveProfile(getSettings());
    const isPermanent = Boolean(permanent);
    const res = await deleteMcpeMusicProject(resourcePacksDir, isPermanent);
    pushActivity({
      title: tr(lang, 'ลบโปรเจกต์เพลง MCPE', 'Deleted MCPE Music project'),
      detail: isPermanent
        ? tr(lang, 'ลบไฟล์แพ็กเพลง MCPE ถาวรออกจากเครื่อง', 'Permanently deleted MCPE Music pack files')
        : tr(lang, 'ย้ายไฟล์แพ็กเพลง MCPE ไปที่ถังขยะ (กู้คืนได้)', 'Moved MCPE Music pack files to Recycle Bin'),
      mode: 'projects',
      aiTag: 'Local',
    });
    return { ...res, state: buildAppStateSnapshot() };
  });

  // Error Checker
  ipcMain.handle('checker:scan', (_e, targetPath: string, label?: string) => {
    const lang = currentLang();
    const report = scanPackTarget(targetPath, label, lang);
    const matchingProject = buildAppStateSnapshot().projects.find((p) => p.dirPath === targetPath);
    if (matchingProject) {
      matchingProject.lastErrorCount = report.issues.filter((i) => i.severity === 'error').length;
      matchingProject.lastWarningCount = report.issues.filter((i) => i.severity === 'warning').length;
      upsertProject(matchingProject);
    }
    return report;
  });

  ipcMain.handle('checker:pickTarget', async (_e, kind: 'folder' | 'mcpack') => {
    const lang = currentLang();
    if (!mainWindow) return null;
    const picked = await dialog.showOpenDialog(mainWindow, {
      title:
        kind === 'folder'
          ? tr(lang, 'เลือกโฟลเดอร์แพ็กที่จะตรวจสอบ', 'Select pack folder to scan')
          : tr(lang, 'เลือกไฟล์ .mcpack ที่จะตรวจสอบ', 'Select .mcpack file to scan'),
      properties: [kind === 'folder' ? 'openDirectory' : 'openFile'],
      filters:
        kind === 'mcpack'
          ? [{ name: 'Minecraft Pack', extensions: ['mcpack', 'zip'] }]
          : undefined,
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    return picked.filePaths[0];
  });

  ipcMain.handle('checker:fixAll', (_e, targetPath: string, issueIds?: string[]) => {
    const lang = currentLang();
    const fixResult = applyAutoFixesToFolder(targetPath, issueIds, lang);
    const report = scanPackTarget(targetPath, undefined, lang);

    if (fixResult.appliedCount > 0) {
      incrementStat('errorsFixedCount', fixResult.appliedCount);
      pushActivity({
        title: tr(
          lang,
          `แก้ Error อัตโนมัติ ${fixResult.appliedCount} รายการ`,
          `Auto-fixed ${fixResult.appliedCount} issues`,
        ),
        detail: `${path.basename(targetPath)} (${fixResult.changedFiles.join(', ')})`,
        mode: 'error_checker',
        aiTag: 'Local',
      });
      pushNotification({
        title: tr(
          lang,
          `แก้ไขอัตโนมัติแล้ว ${fixResult.appliedCount} รายการ`,
          `Auto-fixed ${fixResult.appliedCount} issues`,
        ),
        body: tr(lang, 'สามารถกด Undo เพื่อย้อนกลับได้', 'Click Undo to restore backups'),
        level: 'success',
      });
    }

    const matchingProject = buildAppStateSnapshot().projects.find((p) => p.dirPath === targetPath);
    if (matchingProject) {
      matchingProject.lastErrorCount = report.issues.filter((i) => i.severity === 'error').length;
      matchingProject.lastWarningCount = report.issues.filter((i) => i.severity === 'warning').length;
      upsertProject(matchingProject);
    }

    return { fixResult, report, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('checker:undo', (_e, undoId: string, targetPath: string) => {
    const lang = currentLang();
    const { restoredCount } = undoAutoFixesById(undoId);
    const report = scanPackTarget(targetPath, undefined, lang);
    if (restoredCount > 0) {
      pushActivity({
        title: tr(
          lang,
          `ย้อนกลับการแก้ Error (${restoredCount} ไฟล์)`,
          `Undid Error fixes (${restoredCount} files)`,
        ),
        detail: path.basename(targetPath),
        mode: 'error_checker',
        aiTag: 'Local',
      });
    }
    return { restoredCount, report, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('checker:contentLogStatus', () => {
    const { activeProfile } = resolveActiveProfile(getSettings());
    return getMinecraftContentLogStatus(activeProfile);
  });

  ipcMain.handle('checker:enableContentLog', () => {
    const { activeProfile } = resolveActiveProfile(getSettings());
    return enableMinecraftContentLog(activeProfile);
  });

  ipcMain.handle('checker:readContentLog', (_e, filePath?: string) => {
    if (filePath) {
      return readAndParseContentLogFile(filePath);
    }
    const { activeProfile } = resolveActiveProfile(getSettings());
    const st = getMinecraftContentLogStatus(activeProfile);
    if (!st.latestLogPath) return null;
    return { filePath: st.latestLogPath, entries: st.latestEntries };
  });

  ipcMain.handle('checker:pickContentLog', async () => {
    const lang = currentLang();
    if (!mainWindow) return null;
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: tr(lang, 'เลือกไฟล์ ContentLog ของ Minecraft Bedrock', 'Select Minecraft Bedrock ContentLog file'),
      properties: ['openFile'],
      filters: [{ name: 'Log / Text', extensions: ['txt', 'log'] }],
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    return picked.filePaths[0];
  });

  // AI Providers
  ipcMain.handle('ai:status', async (_e, provider?: AIProviderId) => {
    return getRuntimeProvider(provider).checkStatus();
  });

  ipcMain.handle('ai:test', async (_e, provider: AIProviderId) => {
    return getRuntimeProvider(provider).testConnection();
  });

  ipcMain.handle('ai:chat', async (_e, payload: AIChatSendPayload) => {
    const lang = currentLang();
    const provider = getRuntimeProvider(payload.provider);
    const canEditFiles = isWritableDirectory(payload.targetDir);

    // Auto-detect any addon file mentioned in prompt or recent conversation so it's loaded immediately
    const mentionedText = [
      payload.prompt,
      ...payload.history.slice(-4).map((m) => m.content),
    ].join('\n');
    const autoFocusFiles =
      canEditFiles && payload.targetDir
        ? extractMentionedRelPathsFromText(payload.targetDir, mentionedText)
        : [];
    const combinedFocusFiles = Array.from(
      new Set([...(payload.focusFiles || []), ...autoFocusFiles]),
    );

    const workspaceContext = canEditFiles
      ? collectWorkspaceContext(payload.targetDir!, combinedFocusFiles, lang)
      : '';
    const mergedContext = [payload.contextSummary, workspaceContext].filter(Boolean).join('\n\n');
    const systemPrompt = getPeaddedSystemPrompt(lang, {
      canEditFiles,
      targetLabel:
        payload.targetLabel || (payload.targetDir ? path.basename(payload.targetDir) : undefined),
    });

    const inspectedFiles: string[] = [...autoFocusFiles];
    const loopHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [
      ...payload.history,
    ];
    let currentPrompt = payload.prompt;
    let currentAttachments = payload.attachments;
    let currentContext: string | undefined = mergedContext || undefined;

    let result = await provider.chat({
      systemPrompt,
      prompt: currentPrompt,
      history: loopHistory,
      attachments: currentAttachments,
      contextSummary: currentContext,
    });

    // Multi-round addon-scoped file inspection loop (strictly jailed to payload.targetDir!)
    const MAX_INSPECT_ROUNDS = 4;
    for (let round = 0; round < MAX_INSPECT_ROUNDS && result.ok && canEditFiles && payload.targetDir; round++) {
      const { requests } = parseAddonInspectRequests(result.content);
      if (requests.length === 0) break;

      const exec = executeAddonInspectRequests(payload.targetDir, requests);
      for (const p of exec.inspectedPaths) {
        if (!inspectedFiles.includes(p)) inspectedFiles.push(p);
      }

      // Feed inspected file contents back to the model for the next turn
      loopHistory.push({ role: 'user', content: currentPrompt });
      loopHistory.push({ role: 'assistant', content: result.content });
      currentPrompt = [
        tr(
          lang,
          '[ผลลัพธ์การเปิดดูไฟล์ภายในโฟลเดอร์แอดออน — จำกัดสิทธิ์เฉพาะโฟลเดอร์นี้เท่านั้น]',
          '[Addon folder file inspection results — strictly scoped to this addon folder]',
        ),
        exec.outputText,
        round === MAX_INSPECT_ROUNDS - 1
          ? tr(
              lang,
              'ตอนนี้ให้สรุปคำตอบสุดท้ายให้ผู้ใช้ได้เลย (และแนบ PEADDED_EDIT หากต้องแก้ไฟล์) โดยไม่ต้องส่ง PEADDED_READ เพิ่มแล้ว',
              'Now provide your final response to the user (with PEADDED_EDIT blocks if file changes are needed) without requesting more reads.',
            )
          : tr(
              lang,
              'ใช้ข้อมูลไฟล์ด้านบนตอบคำถามผู้ใช้ (หรือส่ง PEADDED_READ/PEADDED_LIST/PEADDED_SEARCH เพิ่มได้หากยังต้องดูไฟล์อื่นในแอดออนนี้)',
              'Use the file contents above to answer the user (or emit PEADDED_READ/PEADDED_LIST/PEADDED_SEARCH if you still need another file inside this addon).',
            ),
      ].join('\n\n');
      currentAttachments = [];
      // Keep context compact on subsequent rounds to stay within CLI/token limits
      currentContext = payload.contextSummary || undefined;

      result = await provider.chat({
        systemPrompt,
        prompt: currentPrompt,
        history: loopHistory,
        attachments: currentAttachments,
        contextSummary: currentContext,
      });
    }

    let finalContent = result.content;
    let proposedEdits: import('../shared/types').AIProposedFileEdit[] | undefined;

    if (result.ok) {
      // Strip any residual inspect tags if model emitted them on the final round
      finalContent = parseAddonInspectRequests(finalContent).cleanedText || finalContent;

      if (canEditFiles && payload.targetDir) {
        const parsed = parseProposedFileEdits(finalContent, payload.targetDir, lang);
        finalContent = parsed.cleanedContent;
        if (parsed.proposedEdits.length > 0) {
          proposedEdits = parsed.proposedEdits;
        }
      }

      const modelMeta = result.modelUsed
        ? ` (${result.modelUsed}${result.effortUsed ? ` · ${result.effortUsed}` : ''})`
        : '';
      pushActivity({
        title: payload.prompt.trim().slice(0, 56),
        detail: tr(
          lang,
          `ตอบผ่าน ${payload.provider === 'antigravity' ? 'Antigravity ภายในเครื่อง' : 'API'}${modelMeta}`,
          `Replied via ${payload.provider === 'antigravity' ? 'Local Antigravity' : 'API'}${modelMeta}`,
        ),
        mode: 'ai_agent',
        aiTag: payload.provider === 'antigravity' ? 'Antigravity' : 'API',
      });
    }

    return {
      response: {
        ok: result.ok,
        provider: payload.provider,
        content: finalContent,
        error: result.error,
        modelUsed: result.modelUsed,
        effortUsed: result.effortUsed,
        editTargetDir: proposedEdits && proposedEdits.length > 0 ? payload.targetDir : undefined,
        editTargetLabel:
          proposedEdits && proposedEdits.length > 0
            ? payload.targetLabel || (payload.targetDir ? path.basename(payload.targetDir) : undefined)
            : undefined,
        proposedEdits,
        inspectedFiles: inspectedFiles.length > 0 ? inspectedFiles : undefined,
      },
      state: buildAppStateSnapshot(),
    };
  });

  ipcMain.handle(
    'ai:applyFileEdits',
    (
      _e,
      targetDir: string,
      edits: Array<{ relPath: string; action: AIFileEditAction; content: string }>,
    ) => {
      const lang = currentLang();
      const beforeErrorCount = isWritableDirectory(targetDir)
        ? scanPackTarget(targetDir, undefined, lang).issues.filter((i) => i.severity === 'error').length
        : 0;

      const result = applyAiFileEditsToFolder(targetDir, edits);
      let report: import('../shared/types').ScanReport | undefined;

      if (isWritableDirectory(targetDir)) {
        report = scanPackTarget(targetDir, undefined, lang);
        result.report = report;

        const afterErrorCount = report.issues.filter((i) => i.severity === 'error').length;
        const resolvedErrors = Math.max(0, beforeErrorCount - afterErrorCount);
        if (resolvedErrors > 0) {
          incrementStat('errorsFixedCount', resolvedErrors);
        }

        const matchingProject = buildAppStateSnapshot().projects.find((p) => p.dirPath === targetDir);
        if (matchingProject) {
          matchingProject.lastErrorCount = afterErrorCount;
          matchingProject.lastWarningCount = report.issues.filter((i) => i.severity === 'warning').length;
          matchingProject.updatedAt = Date.now();
          upsertProject(matchingProject);
        }
      }

      if (result.appliedCount > 0) {
        const activeProv = getSettings().ai.activeProvider;
        pushActivity({
          title: tr(
            lang,
            `AI แก้ไขไฟล์ ${result.appliedCount} ไฟล์`,
            `AI edited ${result.appliedCount} file(s)`,
          ),
          detail: `${path.basename(targetDir)} (${result.changedFiles.join(', ')})`,
          mode: 'ai_agent',
          aiTag: activeProv === 'antigravity' ? 'Antigravity' : 'API',
        });
        pushNotification({
          title: tr(
            lang,
            `AI แก้ไขไฟล์แล้ว ${result.appliedCount} ไฟล์`,
            `AI applied edits to ${result.appliedCount} file(s)`,
          ),
          body: tr(lang, 'สามารถกด Undo ในแชทเพื่อย้อนกลับได้', 'Click Undo in chat anytime to revert'),
          level: 'success',
        });
      }

      return { result, state: buildAppStateSnapshot() };
    },
  );

  ipcMain.handle('ai:undoFileEdits', (_e, undoId: string, targetDir: string) => {
    const lang = currentLang();
    const { restoredCount } = undoAiFileEditsById(undoId);
    let report: import('../shared/types').ScanReport | undefined;

    if (isWritableDirectory(targetDir)) {
      report = scanPackTarget(targetDir, undefined, lang);
      const matchingProject = buildAppStateSnapshot().projects.find((p) => p.dirPath === targetDir);
      if (matchingProject) {
        matchingProject.lastErrorCount = report.issues.filter((i) => i.severity === 'error').length;
        matchingProject.lastWarningCount = report.issues.filter((i) => i.severity === 'warning').length;
        upsertProject(matchingProject);
      }
    }

    if (restoredCount > 0) {
      pushActivity({
        title: tr(
          lang,
          `ย้อนกลับการแก้ไฟล์ของ AI (${restoredCount} ไฟล์)`,
          `Reverted AI file edits (${restoredCount} file(s))`,
        ),
        detail: path.basename(targetDir),
        mode: 'ai_agent',
        aiTag: 'Local',
      });
    }

    return { restoredCount, report, state: buildAppStateSnapshot() };
  });

  ipcMain.handle('ai:pickTargetFolder', async () => {
    const lang = currentLang();
    if (!mainWindow) return null;
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: tr(lang, 'เลือกโฟลเดอร์แพ็กให้ AI Agent อ่านและแก้ไข', 'Select pack folder for AI Agent'),
      properties: ['openDirectory'],
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    return picked.filePaths[0];
  });

  ipcMain.handle('ai:pickAttachments', async () => {
    const lang = currentLang();
    if (!mainWindow) return [];
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: tr(
        lang,
        'แนบไฟล์ให้ AI วิเคราะห์ (UI JSON / เพลง / Log)',
        'Attach files for AI analysis (UI JSON / Audio / Log)',
      ),
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: tr(lang, 'ไฟล์ที่รองรับ', 'Supported Files'),
          extensions: ['json', 'log', 'txt', 'mp3', 'ogg', 'wav', 'mcpack'],
        },
      ],
    });
    if (picked.canceled || picked.filePaths.length === 0) return [];

    const out: ChatAttachment[] = [];
    for (const filePath of picked.filePaths) {
      try {
        const stat = fs.statSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const kind: ChatAttachment['kind'] =
          ext === '.mp3' || ext === '.ogg' || ext === '.wav'
            ? 'audio'
            : ext === '.log' || ext === '.txt'
              ? 'log'
              : 'ui';
        let textPreview: string | undefined;
        if (kind !== 'audio' && stat.size <= 250_000) {
          textPreview = fs.readFileSync(filePath, 'utf8').slice(0, 4000);
        }
        out.push({
          id: crypto.randomUUID(),
          name: path.basename(filePath),
          path: filePath,
          kind,
          size: stat.size,
          textPreview,
        });
      } catch {
        // ignore unreadable file
      }
    }
    return out;
  });

  // System utilities
  ipcMain.handle('system:pickMinecraftFolder', async () => {
    const lang = currentLang();
    if (!mainWindow) return null;
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: tr(lang, 'เลือกโฟลเดอร์ com.mojang ของ Minecraft Bedrock', 'Select Minecraft Bedrock com.mojang folder'),
      properties: ['openDirectory'],
    });
    if (picked.canceled || !picked.filePaths[0]) return null;
    return picked.filePaths[0];
  });

  ipcMain.handle('system:openPath', async (_e, targetPath: string) => {
    if (targetPath && fs.existsSync(targetPath)) {
      await shell.openPath(targetPath);
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  pendingExternalFiles = extractSupportedFilesFromArgv(process.argv.slice(1));

  app.on('second-instance', (_event, argv) => {
    const incoming = extractSupportedFilesFromArgv(argv.slice(1));
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      if (incoming.length > 0) {
        mainWindow.webContents.send('app:externalFiles', incoming);
      }
    } else if (incoming.length > 0) {
      pendingExternalFiles.push(...incoming);
    }
  });

  app.whenReady().then(() => {
    registerIpcHandlers();
    createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
