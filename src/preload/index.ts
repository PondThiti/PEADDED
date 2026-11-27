import { contextBridge, ipcRenderer } from 'electron';
import type {
  AIChatSendPayload,
  AIFileEditAction,
  AIProviderConfigPatch,
  AIProviderId,
  AppSettings,
  ExportGuiPayload,
  GuiConfig,
  GuiMediaPayload,
  MusicSlotId,
  PeaddedApi,
  SaveMcpeTrackPayload,
  SaveMusicPayload,
} from '../shared/types';

const api: PeaddedApi = {
  windowMinimize: () => ipcRenderer.send('window:minimize'),
  windowMaximize: () => ipcRenderer.send('window:maximize'),
  windowClose: () => ipcRenderer.send('window:close'),

  getAppState: () => ipcRenderer.invoke('app:state'),
  updateSettings: (patch: Partial<Omit<AppSettings, 'ai'>>) =>
    ipcRenderer.invoke('settings:update', patch),
  updateAIConfig: (patch: AIProviderConfigPatch) => ipcRenderer.invoke('settings:updateAI', patch),
  markNotificationsRead: () => ipcRenderer.invoke('notifications:readAll'),
  clearHistory: () => ipcRenderer.invoke('activities:clear'),

  saveGuiProject: (projectId: string | undefined, config: GuiConfig, media?: GuiMediaPayload) =>
    ipcRenderer.invoke('gui:save', projectId, config, media),
  loadGuiProjectMedia: (projectId: string) => ipcRenderer.invoke('gui:loadMedia', projectId),
  exportGuiProject: (payload: ExportGuiPayload) => ipcRenderer.invoke('gui:export', payload),
  setProjectIcon: (projectId: string, iconDataUrl: string | null) =>
    ipcRenderer.invoke('projects:setIcon', projectId, iconDataUrl),
  deleteProject: (projectId: string, permanent = false) =>
    ipcRenderer.invoke('projects:delete', projectId, permanent),
  deleteInstalledPack: (dirPath: string, permanent = false) =>
    ipcRenderer.invoke('projects:deleteInstalledPack', dirPath, permanent),
  importPackToProjects: () => ipcRenderer.invoke('projects:import'),
  installMcpackFile: (filePath?: string) => ipcRenderer.invoke('projects:installMcpack', filePath),
  listInstalledPacks: () => ipcRenderer.invoke('projects:installedPacks'),

  setProjectMusicChoice: (projectId: string, choice: 'replace' | 'keep') =>
    ipcRenderer.invoke('music:setChoice', projectId, choice),
  pickAudioFile: () => ipcRenderer.invoke('music:pickAudio'),
  saveProjectMusic: (payload: SaveMusicPayload) => ipcRenderer.invoke('music:save', payload),
  readProjectMusicAudio: (projectId: string, slot: MusicSlotId) =>
    ipcRenderer.invoke('music:readAudio', projectId, slot),
  removeProjectMusic: (projectId: string, slot: MusicSlotId) =>
    ipcRenderer.invoke('music:remove', projectId, slot),

  getMcpeMusicState: () => ipcRenderer.invoke('mcpeMusic:state'),
  getDiscTextures: () => ipcRenderer.invoke('mcpeMusic:discTextures'),
  setMcpeMusicPackInfo: (packName: string, packDescription?: string) =>
    ipcRenderer.invoke('mcpeMusic:setPackInfo', packName, packDescription),
  getMcpeVanillaTracks: (soundId: string) =>
    ipcRenderer.invoke('mcpeMusic:vanillaTracks', soundId),
  readMcpeVanillaAudio: (soundPath: string) =>
    ipcRenderer.invoke('mcpeMusic:readVanillaAudio', soundPath),
  setMcpeMusicIcon: (iconDataUrl: string | null) =>
    ipcRenderer.invoke('mcpeMusic:setIcon', iconDataUrl),
  saveMcpeMusicTrack: (payload: SaveMcpeTrackPayload) =>
    ipcRenderer.invoke('mcpeMusic:saveTrack', payload),
  resetMcpeMusicTrack: (soundId: string) =>
    ipcRenderer.invoke('mcpeMusic:resetTrack', soundId),
  resetAllMcpeMusic: () => ipcRenderer.invoke('mcpeMusic:resetAll'),
  undoResetMcpeMusic: (undoId: string) =>
    ipcRenderer.invoke('mcpeMusic:undoReset', undoId),
  readMcpeTrackAudio: (soundId: string) =>
    ipcRenderer.invoke('mcpeMusic:readAudio', soundId),
  exportMcpeMusicPack: (format: 'mcpack' | 'install_minecraft') =>
    ipcRenderer.invoke('mcpeMusic:export', format),
  uninstallMcpeMusicPack: () => ipcRenderer.invoke('mcpeMusic:uninstall'),
  deleteMcpeMusicProject: (permanent = false) =>
    ipcRenderer.invoke('mcpeMusic:deleteProject', permanent),
  addCustomMcpeSoundId: (soundId: string) =>
    ipcRenderer.invoke('mcpeMusic:addCustomId', soundId),

  getVanillaGameData: () => ipcRenderer.invoke('game:vanillaData'),
  readVanillaUiFile: (relPath: string) => ipcRenderer.invoke('game:readVanillaUi', relPath),

  scanTarget: (targetPath: string, label?: string) =>
    ipcRenderer.invoke('checker:scan', targetPath, label),
  pickScanTarget: (kind: 'folder' | 'mcpack') => ipcRenderer.invoke('checker:pickTarget', kind),
  applyAutoFixes: (targetPath: string, issueIds?: string[]) =>
    ipcRenderer.invoke('checker:fixAll', targetPath, issueIds),
  undoAutoFixes: (undoId: string, targetPath: string) =>
    ipcRenderer.invoke('checker:undo', undoId, targetPath),
  getContentLogStatus: () => ipcRenderer.invoke('checker:contentLogStatus'),
  enableContentLog: () => ipcRenderer.invoke('checker:enableContentLog'),
  readContentLogFile: (filePath?: string) => ipcRenderer.invoke('checker:readContentLog', filePath),
  pickContentLogFile: () => ipcRenderer.invoke('checker:pickContentLog'),

  aiCheckStatus: (provider?: AIProviderId) => ipcRenderer.invoke('ai:status', provider),
  aiTestConnection: (provider: AIProviderId) => ipcRenderer.invoke('ai:test', provider),
  aiSendMessage: (payload: AIChatSendPayload) => ipcRenderer.invoke('ai:chat', payload),
  aiApplyFileEdits: (
    targetDir: string,
    edits: Array<{ relPath: string; action: AIFileEditAction; content: string }>,
  ) => ipcRenderer.invoke('ai:applyFileEdits', targetDir, edits),
  aiUndoFileEdits: (undoId: string, targetDir: string) =>
    ipcRenderer.invoke('ai:undoFileEdits', undoId, targetDir),
  aiPickTargetFolder: () => ipcRenderer.invoke('ai:pickTargetFolder'),
  pickChatAttachments: () => ipcRenderer.invoke('ai:pickAttachments'),

  pickMinecraftFolder: () => ipcRenderer.invoke('system:pickMinecraftFolder'),
  openPath: (targetPath: string) => ipcRenderer.invoke('system:openPath', targetPath),
  onExternalFiles: (callback: (files: string[]) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, files: string[]) => callback(files);
    ipcRenderer.on('app:externalFiles', handler);
    return () => ipcRenderer.removeListener('app:externalFiles', handler);
  },
};

contextBridge.exposeInMainWorld('peadded', api);
