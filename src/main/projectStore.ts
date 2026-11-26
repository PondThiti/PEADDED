import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, safeStorage, shell } from 'electron';
import type {
  ActivityItem,
  AIProviderConfigPatch,
  AppSettings,
  AppStateSnapshot,
  DashboardStats,
  ModeId,
  NotificationItem,
  ProjectRecord,
} from '../shared/types';
import { resolveActiveProfile } from './minecraftPaths';
import { readPackIconDataUrl } from './packInstaller';

interface PersistedDatabase {
  settings: AppSettings;
  encryptedApiKeyBase64: string;
  plainFallbackApiKey?: string;
  projects: ProjectRecord[];
  stats: {
    guiCreatedCount: number;
    musicEditedCount: number;
    errorsFixedCount: number;
  };
  activities: ActivityItem[];
  notifications: NotificationItem[];
}

function defaultSettings(): AppSettings {
  const userName = os.userInfo().username || 'Creator';
  return {
    theme: 'dark',
    language: 'th',
    sidebarCollapsed: false,
    selectedProfileId: '',
    customMinecraftPath: '',
    useDevFolders: false,
    profile: {
      name: userName,
      role: 'Pack Creator',
      signedIn: true,
    },
    ai: {
      activeProvider: 'antigravity',
      api: {
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        effort: '',
        hasKey: false,
      },
      antigravity: {
        binaryPath: '',
        model: '',
        effort: '',
      },
    },
  };
}

function defaultDatabase(): PersistedDatabase {
  return {
    settings: defaultSettings(),
    encryptedApiKeyBase64: '',
    projects: [],
    stats: {
      guiCreatedCount: 0,
      musicEditedCount: 0,
      errorsFixedCount: 0,
    },
    activities: [],
    notifications: [],
  };
}

function dbPath(): string {
  return path.join(app.getPath('userData'), 'peadded-v032-store.json');
}

export function getProjectsRootDir(): string {
  const dir = path.join(app.getPath('userData'), 'projects');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

let cachedDb: PersistedDatabase | null = null;

function loadDb(): PersistedDatabase {
  if (cachedDb) return cachedDb;
  const defaults = defaultDatabase();
  try {
    const file = dbPath();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<PersistedDatabase>;
      cachedDb = {
        settings: {
          ...defaults.settings,
          ...parsed.settings,
          profile: {
            ...defaults.settings.profile,
            ...parsed.settings?.profile,
          },
          ai: {
            activeProvider:
              parsed.settings?.ai?.activeProvider || defaults.settings.ai.activeProvider,
            api: {
              ...defaults.settings.ai.api,
              ...parsed.settings?.ai?.api,
            },
            antigravity: {
              ...defaults.settings.ai.antigravity,
              ...parsed.settings?.ai?.antigravity,
            },
          },
        },
        encryptedApiKeyBase64: parsed.encryptedApiKeyBase64 || '',
        plainFallbackApiKey: parsed.plainFallbackApiKey,
        projects: Array.isArray(parsed.projects)
          ? parsed.projects.filter((p) => p && typeof p.dirPath === 'string' && fs.existsSync(p.dirPath))
          : [],
        stats: {
          guiCreatedCount: parsed.stats?.guiCreatedCount ?? 0,
          musicEditedCount: parsed.stats?.musicEditedCount ?? 0,
          errorsFixedCount: parsed.stats?.errorsFixedCount ?? 0,
        },
        activities: Array.isArray(parsed.activities) ? parsed.activities.slice(0, 60) : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications.slice(0, 30) : [],
      };
      cachedDb.settings.ai.api.hasKey = Boolean(getDecryptedApiKeyInternal(cachedDb));
      return cachedDb;
    }
  } catch {
    // fallback to clean store
  }
  cachedDb = defaults;
  return cachedDb;
}

function saveDb(): void {
  const db = loadDb();
  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(db, null, 2), 'utf8');
}

function getDecryptedApiKeyInternal(db: PersistedDatabase): string {
  if (db.encryptedApiKeyBase64) {
    try {
      if (safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(Buffer.from(db.encryptedApiKeyBase64, 'base64'));
      }
    } catch {
      return '';
    }
  }
  return db.plainFallbackApiKey || '';
}

export function getDecryptedApiKey(): string {
  return getDecryptedApiKeyInternal(loadDb());
}

function saveApiKeySecurely(apiKey: string): void {
  const db = loadDb();
  const trimmed = apiKey.trim();
  if (!trimmed) {
    db.encryptedApiKeyBase64 = '';
    delete db.plainFallbackApiKey;
    db.settings.ai.api.hasKey = false;
    saveDb();
    return;
  }
  if (safeStorage.isEncryptionAvailable()) {
    db.encryptedApiKeyBase64 = safeStorage.encryptString(trimmed).toString('base64');
    delete db.plainFallbackApiKey;
  } else {
    db.encryptedApiKeyBase64 = '';
    db.plainFallbackApiKey = trimmed;
  }
  db.settings.ai.api.hasKey = true;
  saveDb();
}

export function getSettings(): AppSettings {
  return loadDb().settings;
}

export function patchSettings(patch: Partial<Omit<AppSettings, 'ai'>>): AppSettings {
  const db = loadDb();
  db.settings = {
    ...db.settings,
    ...patch,
    profile: patch.profile
      ? { ...db.settings.profile, ...patch.profile }
      : db.settings.profile,
  };
  saveDb();
  return db.settings;
}

export function patchAIConfig(patch: AIProviderConfigPatch): AppSettings {
  const db = loadDb();
  if (patch.activeProvider) {
    db.settings.ai.activeProvider = patch.activeProvider;
  }
  if (patch.api) {
    if (patch.api.baseUrl !== undefined) db.settings.ai.api.baseUrl = patch.api.baseUrl.trim();
    if (patch.api.model !== undefined) db.settings.ai.api.model = patch.api.model.trim();
    if (patch.api.effort !== undefined) db.settings.ai.api.effort = patch.api.effort;
    if (patch.api.clearKey) {
      saveApiKeySecurely('');
    } else if (patch.api.apiKey !== undefined && patch.api.apiKey.trim()) {
      saveApiKeySecurely(patch.api.apiKey);
    }
  }
  if (patch.antigravity) {
    if (patch.antigravity.binaryPath !== undefined) {
      db.settings.ai.antigravity.binaryPath = patch.antigravity.binaryPath.trim();
    }
    if (patch.antigravity.model !== undefined) {
      db.settings.ai.antigravity.model = patch.antigravity.model.trim();
    }
    if (patch.antigravity.effort !== undefined) {
      db.settings.ai.antigravity.effort = patch.antigravity.effort;
    }
  }
  saveDb();
  return db.settings;
}

export function findProject(projectId: string): ProjectRecord | undefined {
  return loadDb().projects.find((p) => p.id === projectId);
}

export function upsertProject(project: ProjectRecord, isNewGui = false): ProjectRecord {
  const db = loadDb();
  // Strip derived/transient image blobs before persisting JSON store so startup stays fast
  const cleanGuiConfig = { ...project.guiConfig };
  delete cleanGuiConfig.customBgDataUrl;
  const toPersist: ProjectRecord = {
    ...project,
    guiConfig: cleanGuiConfig,
    iconDataUrl: undefined,
  };
  const idx = db.projects.findIndex((p) => p.id === project.id);
  if (idx >= 0) {
    db.projects[idx] = toPersist;
  } else {
    db.projects.unshift(toPersist);
    if (isNewGui) db.stats.guiCreatedCount += 1;
  }
  saveDb();
  return {
    ...toPersist,
    iconDataUrl: readPackIconDataUrl(toPersist.dirPath),
  };
}

function isPathInsideDir(targetPath: string, parentDir: string): boolean {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedParent = path.resolve(parentDir);
  if (process.platform === 'win32') {
    const t = resolvedTarget.toLowerCase();
    const p = resolvedParent.toLowerCase();
    return t.startsWith(p.endsWith(path.sep) ? p : p + path.sep);
  }
  return resolvedTarget.startsWith(
    resolvedParent.endsWith(path.sep) ? resolvedParent : resolvedParent + path.sep,
  );
}

export async function removeProject(projectId: string, permanent = false): Promise<void> {
  const db = loadDb();
  const existing = db.projects.find((p) => p.id === projectId);
  if (existing && fs.existsSync(existing.dirPath) && isPathInsideDir(existing.dirPath, getProjectsRootDir())) {
    const resolvedDir = path.resolve(existing.dirPath);
    if (permanent) {
      fs.rmSync(resolvedDir, { recursive: true, force: true });
    } else {
      await shell.trashItem(resolvedDir);
    }
  }
  db.projects = db.projects.filter((p) => p.id !== projectId);
  saveDb();
}

export function incrementStat(
  key: 'guiCreatedCount' | 'musicEditedCount' | 'errorsFixedCount',
  delta = 1,
): void {
  const db = loadDb();
  db.stats[key] = Math.max(0, db.stats[key] + delta);
  saveDb();
}

export function pushActivity(input: {
  title: string;
  detail: string;
  mode: ModeId;
  aiTag?: 'API' | 'Antigravity' | 'Local';
}): void {
  const db = loadDb();
  db.activities.unshift({
    id: crypto.randomUUID(),
    title: input.title,
    detail: input.detail,
    mode: input.mode,
    aiTag: input.aiTag,
    timestamp: Date.now(),
  });
  db.activities = db.activities.slice(0, 50);
  saveDb();
}

export function clearActivities(): void {
  const db = loadDb();
  db.activities = [];
  saveDb();
}

export function pushNotification(input: {
  title: string;
  body: string;
  level: 'info' | 'success' | 'warning' | 'error';
}): void {
  const db = loadDb();
  db.notifications.unshift({
    id: crypto.randomUUID(),
    title: input.title,
    body: input.body,
    level: input.level,
    timestamp: Date.now(),
    read: false,
  });
  db.notifications = db.notifications.slice(0, 25);
  saveDb();
}

export function markAllNotificationsRead(): void {
  const db = loadDb();
  for (const n of db.notifications) n.read = true;
  saveDb();
}

export function buildAppStateSnapshot(): AppStateSnapshot {
  const db = loadDb();
  const { profiles, activeProfile, resourcePacksDir } = resolveActiveProfile(db.settings);
  const stats: DashboardStats = {
    projectCount: db.projects.length,
    guiCreatedCount: db.stats.guiCreatedCount,
    musicEditedCount: db.stats.musicEditedCount,
    errorsFixedCount: db.stats.errorsFixedCount,
  };

  return {
    version: app.getVersion(),
    settings: db.settings,
    projects: db.projects.map((p) => ({
      ...p,
      iconDataUrl: readPackIconDataUrl(p.dirPath),
    })),
    stats,
    activities: db.activities,
    notifications: db.notifications,
    profiles,
    activeProfile,
    resourcePacksDir,
  };
}
