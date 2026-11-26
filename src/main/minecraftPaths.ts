import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tr } from '../shared/i18n';
import type { AppLanguage, AppSettings, MinecraftInstallProfile } from '../shared/types';

function dirExists(p: string): boolean {
  try {
    return fs.existsSync(p) && fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function getLatestActivityTime(comMojangDir: string): number {
  const candidates = [
    path.join(comMojangDir, 'minecraftpe', 'options.txt'),
    path.join(comMojangDir, 'minecraftpe', 'global_resource_packs.json'),
    comMojangDir,
  ];
  let latest = 0;
  for (const c of candidates) {
    try {
      const stat = fs.statSync(c);
      if (stat.mtimeMs > latest) latest = stat.mtimeMs;
    } catch {
      // ignore missing
    }
  }
  return latest;
}

function discoverGdkProfiles(
  baseFolderName: string,
  edition: 'bedrock-gdk' | 'bedrock-preview',
  displayPrefix: string,
): MinecraftInstallProfile[] {
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const rootDir = path.join(appData, baseFolderName);
  const usersDir = path.join(rootDir, 'Users');
  const sharedComMojang = path.join(usersDir, 'Shared', 'games', 'com.mojang');

  const results: MinecraftInstallProfile[] = [];
  if (!dirExists(rootDir)) return results;

  const userDirs: Array<{ userId: string; comMojang: string; mtime: number }> = [];
  if (dirExists(usersDir)) {
    try {
      for (const entry of fs.readdirSync(usersDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.toLowerCase() === 'shared') continue;
        const userComMojang = path.join(usersDir, entry.name, 'games', 'com.mojang');
        if (dirExists(userComMojang)) {
          userDirs.push({
            userId: entry.name,
            comMojang: userComMojang,
            mtime: getLatestActivityTime(userComMojang),
          });
        }
      }
    } catch {
      // ignore
    }
  }

  userDirs.sort((a, b) => b.mtime - a.mtime);
  const packsDir = dirExists(sharedComMojang)
    ? sharedComMojang
    : userDirs[0]?.comMojang || sharedComMojang;

  for (let i = 0; i < userDirs.length; i++) {
    const u = userDirs[i];
    results.push({
      id: `${edition}-user-${u.userId}`,
      label: `${displayPrefix} (User ${u.userId})`,
      sublabel: packsDir,
      edition,
      packsBaseDir: packsDir,
      worldsBaseDir: u.comMojang,
      exists: true,
      isRecommended: edition === 'bedrock-gdk' && i === 0,
    });
  }

  if (dirExists(sharedComMojang) || results.length === 0) {
    results.push({
      id: `${edition}-shared`,
      label: `${displayPrefix} (Shared)`,
      sublabel: sharedComMojang,
      edition,
      packsBaseDir: sharedComMojang,
      worldsBaseDir: sharedComMojang,
      exists: dirExists(sharedComMojang),
      isRecommended: edition === 'bedrock-gdk' && userDirs.length === 0 && dirExists(sharedComMojang),
    });
  }

  return results;
}

function detectMinecraftProfiles(
  lang: AppLanguage,
  customPath?: string,
): MinecraftInstallProfile[] {
  const profiles: MinecraftInstallProfile[] = [];

  profiles.push(...discoverGdkProfiles('Minecraft Bedrock', 'bedrock-gdk', 'Minecraft Bedrock'));

  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const uwpComMojang = path.join(
    localAppData,
    'Packages',
    'Microsoft.MinecraftUWP_8wekyb3d8bbwe',
    'LocalState',
    'games',
    'com.mojang',
  );
  if (dirExists(uwpComMojang)) {
    profiles.push({
      id: 'bedrock-uwp',
      label: 'Minecraft Bedrock (UWP)',
      sublabel: uwpComMojang,
      edition: 'bedrock-uwp',
      packsBaseDir: uwpComMojang,
      worldsBaseDir: uwpComMojang,
      exists: true,
      isRecommended: !profiles.some((p) => p.isRecommended),
    });
  }

  profiles.push(
    ...discoverGdkProfiles('Minecraft Bedrock Preview', 'bedrock-preview', 'Minecraft Preview'),
  );

  if (profiles.length === 0) {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    const fallback = path.join(
      appData,
      'Minecraft Bedrock',
      'Users',
      'Shared',
      'games',
      'com.mojang',
    );
    profiles.push({
      id: 'bedrock-gdk-shared',
      label: tr(lang, 'Minecraft Bedrock (ค่าเริ่มต้น)', 'Minecraft Bedrock (Default)'),
      sublabel: fallback,
      edition: 'bedrock-gdk',
      packsBaseDir: fallback,
      worldsBaseDir: fallback,
      exists: false,
      isRecommended: true,
    });
  }

  if (customPath && customPath.trim()) {
    const trimmed = customPath.trim();
    profiles.push({
      id: 'custom',
      label: tr(lang, 'โฟลเดอร์กำหนดเอง (com.mojang)', 'Custom Folder (com.mojang)'),
      sublabel: trimmed,
      edition: 'custom',
      packsBaseDir: trimmed,
      worldsBaseDir: trimmed,
      exists: dirExists(trimmed),
      isRecommended: false,
    });
  }

  return profiles;
}

export function resolveActiveProfile(settings: AppSettings): {
  profiles: MinecraftInstallProfile[];
  activeProfile: MinecraftInstallProfile;
  resourcePacksDir: string;
  behaviorPacksDir: string;
} {
  const profiles = detectMinecraftProfiles(settings.language || 'th', settings.customMinecraftPath);
  let active =
    profiles.find((p) => p.id === settings.selectedProfileId) ||
    profiles.find((p) => p.isRecommended) ||
    profiles[0];

  if (settings.selectedProfileId === 'custom' && settings.customMinecraftPath.trim()) {
    const custom = profiles.find((p) => p.id === 'custom');
    if (custom) active = custom;
  }

  const resourcePacksDir = path.join(
    active.packsBaseDir,
    settings.useDevFolders ? 'development_resource_packs' : 'resource_packs',
  );
  const behaviorPacksDir = path.join(
    active.packsBaseDir,
    settings.useDevFolders ? 'development_behavior_packs' : 'behavior_packs',
  );

  return { profiles, activeProfile: active, resourcePacksDir, behaviorPacksDir };
}
