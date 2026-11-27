import type { GuiScreenId, GuiScreenLayout } from './guiScreens';

export type {
  GuiButtonActionId,
  GuiButtonItem,
  GuiScreenId,
  GuiScreenLayout,
  GuiWidgetKind,
  GuiWidgetLayout,
} from './guiScreens';

export type ModeId =
  | 'dashboard'
  | 'gui_creator'
  | 'music_editor'
  | 'mcpe_music'
  | 'error_checker'
  | 'ai_agent'
  | 'projects'
  | 'settings'
  | 'help';

export type ThemeMode = 'dark' | 'light';
export type AppLanguage = 'th' | 'en';
export type AIProviderId = 'api' | 'antigravity';
export type AIEffortLevel = '' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export type AIFileEditAction = 'write' | 'delete';
export type AnimePresetId =
  | 'sakura_drift'
  | 'night_sky'
  | 'amber_dusk'
  | 'snow_petals'
  | 'static_custom';

export type BgMediaType = 'preset' | 'image' | 'gif' | 'video';
export type BgLoopMode = 'crossfade' | 'pingpong' | 'normal';
export type OverlayFitMode = 'contain' | 'cover';
export type GuiButtonStyle = 'glass' | 'solid' | 'minimal';
export type GuiTextAlign = 'left' | 'center' | 'right';
export type GuiTextDirection = 'ltr' | 'rtl';
export type LoadingLogoMode = 'default' | 'image' | 'text' | 'hidden';
export type AvatarNamePosition = 'top' | 'bottom' | 'left' | 'right' | 'hidden';
export type AvatarFrameStyle = 'accent' | 'subtle';

export type BuiltinFontType =
  | 'smooth'
  | 'default'
  | 'MinecraftTen'
  | 'NotoSans'
  | 'Nunito'
  | 'ComicRelief'
  | 'SamsungOne700';

export type NomeDesuFontType = BuiltinFontType | (string & {});

export interface CustomFontEntry {
  id: string;
  name: string;
  fileName: string;
  fontName: string;
}

export interface CustomVanillaUiOverride {
  relPath: string;
  namespace: string;
  jsonText: string;
  enabled: boolean;
}

export interface GameSettingsOption {
  id: string;
  labelKey: string;
  label: string;
  kind: 'toggle' | 'slider' | 'dropdown' | 'text' | 'button' | 'header';
  sampleValue?: string;
}

export interface GameSettingsCategory {
  id: string;
  group: 'controls' | 'general' | 'world' | 'social';
  titleEn: string;
  titleTh: string;
  sectionKey: string;
  sourceFile: string;
  options: GameSettingsOption[];
}

export interface VanillaUiFileSummary {
  relPath: string;
  fileName: string;
  namespace: string;
  category: 'menu' | 'gameplay' | 'container' | 'workstation' | 'settings' | 'store' | 'dialog' | 'common';
  controlCount: number;
  rootControls: string[];
  linkedScreenId?: GuiScreenId;
}

export interface VanillaGameDataSnapshot {
  loadedFromGame: boolean;
  gameDataDir: string | null;
  settingsCatalog: GameSettingsCategory[];
  vanillaUiFiles: VanillaUiFileSummary[];
  titleLogoDataUrl?: string;
}

export interface GameLogEntry {
  id: string;
  timestamp: string;
  severity: ErrorSeverity;
  subsystem: string;
  message: string;
  guessedFile?: string;
  guessedControl?: string;
  rawLine: string;
}

export interface ContentLogFileMeta {
  name: string;
  path: string;
  size: number;
  mtimeMs: number;
}

export interface ContentLogStatus {
  optionsPath: string | null;
  contentLogFileEnabled: boolean;
  contentLogGuiEnabled: boolean;
  logDirs: string[];
  logFiles: ContentLogFileMeta[];
  latestLogPath: string | null;
  latestEntries: GameLogEntry[];
}

export type MusicSlotId =
  | 'custom.music.0'
  | 'custom.music.1'
  | 'custom.music.2'
  | 'custom.music.3'
  | 'music.menu'
  | 'music.game';

export type ErrorSeverity = 'error' | 'warning' | 'info';

export interface AIProviderConfig {
  activeProvider: AIProviderId;
  api: {
    baseUrl: string;
    model: string;
    effort: AIEffortLevel;
    hasKey: boolean;
  };
  antigravity: {
    binaryPath: string;
    model: string;
    effort: AIEffortLevel;
  };
}

export interface AIProviderConfigPatch {
  activeProvider?: AIProviderId;
  api?: {
    baseUrl?: string;
    model?: string;
    effort?: AIEffortLevel;
    apiKey?: string;
    clearKey?: boolean;
  };
  antigravity?: {
    binaryPath?: string;
    model?: string;
    effort?: AIEffortLevel;
  };
}

export interface AIModelOption {
  id: string;
  label: string;
  efforts?: Exclude<AIEffortLevel, ''>[];
}

export interface AIStatus {
  provider: AIProviderId;
  connected: boolean;
  statusText: string;
  detail?: string;
  models?: AIModelOption[];
}

export interface AIProposedFileEdit {
  id: string;
  relPath: string;
  action: AIFileEditAction;
  summary: string;
  content: string;
  originalContent?: string;
  existedBefore?: boolean;
}

export interface AIAppliedEditResult {
  appliedCount: number;
  undoId: string | null;
  changedFiles: string[];
  skippedFiles: string[];
  report?: ScanReport;
}

export interface ChatAttachment {
  id: string;
  name: string;
  path?: string;
  kind: 'ui' | 'audio' | 'log';
  size: number;
  textPreview?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  provider?: AIProviderId;
  modelUsed?: string;
  effortUsed?: AIEffortLevel;
  attachments?: ChatAttachment[];
  isError?: boolean;
  editTargetDir?: string;
  editTargetLabel?: string;
  proposedEdits?: AIProposedFileEdit[];
  editStatus?: 'pending' | 'applied' | 'declined' | 'undone';
  editUndoId?: string | null;
  editAppliedFiles?: string[];
  inspectedFiles?: string[];
}

export interface GuiConfig {
  packName: string;
  description: string;
  author: string;
  version: [number, number, number];
  minEngineVersion: [number, number, number];
  animePreset: AnimePresetId;
  useBackgroundAnimation: boolean;
  frameDuration: number;
  frameCount: number;
  accentHex: string;
  buttonStyle?: GuiButtonStyle;
  gradientAlpha: number;
  blackOverlayAlpha: number;
  useGradientRenderer: boolean;
  fontType: NomeDesuFontType;
  hideEnchantedText: boolean;
  enableChunkPosition: boolean;
  enableHighlightItems: boolean;
  showBackButtonLabel: boolean;
  hasCustomPackIcon?: boolean;
  bgMediaType?: BgMediaType;
  bgMediaName?: string;
  bgMediaFrameCount?: number;
  bgMediaSourceFrameCount?: number;
  bgMediaDurationSec?: number;
  bgMediaSourceFps?: number;
  bgMediaAutoFrameDuration?: number;
  bgMediaAutoFrameCount?: number;
  bgLoopMode?: BgLoopMode;
  uniformGridSlotSize?: number;
  uniformGridSlotGap?: number;
  customBgDataUrl?: string;
  customAnimEnabled?: boolean;
  customAnimName?: string;
  customAnimFrameCount?: number;
  customAnimFrameDuration?: number;
  customAnimSourceFrameCount?: number;
  customAnimDurationSec?: number;
  customAnimSourceFps?: number;
  customAnimAutoFrameDuration?: number;
  customAnimFit?: OverlayFitMode;
  chromaKeyThreshold?: number;
  chromaKeySmoothness?: number;
  customFonts?: CustomFontEntry[];
  defaultTextAlign?: GuiTextAlign;
  defaultTextDirection?: GuiTextDirection;
  loadingLogoMode?: LoadingLogoMode;
  loadingLogoText?: string;
  loadingLogoColor?: string;
  loadingLogoAlign?: GuiTextAlign;
  loadingLogoFontScale?: number;
  loadingLogoImageName?: string;
  hasCustomLoadingLogo?: boolean;
  customUiOverrides?: Record<string, CustomVanillaUiOverride>;
  screens?: Partial<Record<GuiScreenId, GuiScreenLayout>>;
}

export interface GuiMediaPayload {
  packIconDataUrl?: string | null;
  bgStaticDataUrl?: string | null;
  bgFramesDataUrls?: string[];
  clearBgMedia?: boolean;
  animOverlayFramesDataUrls?: string[];
  clearAnimOverlay?: boolean;
  loadingLogoDataUrl?: string | null;
  customFontFiles?: Array<{ fileName: string; base64: string }>;
  removedFontFiles?: string[];
}

export interface LoadedGuiProjectMedia {
  packIconDataUrl?: string;
  bgStaticDataUrl?: string;
  bgFramesDataUrls: string[];
  animOverlayFramesDataUrls: string[];
  loadingLogoDataUrl?: string;
  customFontDataUrls?: Record<string, string>;
}

export interface McpeMusicReplacement {
  soundId: string;
  title: string;
  soundCategory: 'music' | 'record';
  fileName: string;
  relativePath: string;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number;
  updatedAt: number;
}

export interface McpeMusicState {
  packName: string;
  packDescription?: string;
  installedPath: string | null;
  isInstalledInMinecraft: boolean;
  hasCustomIcon: boolean;
  hiddenInProjects?: boolean;
  iconDataUrl?: string;
  replacements: McpeMusicReplacement[];
  customSoundIds: string[];
}

export interface VanillaMusicTrackOption {
  soundPath: string;
  fileName: string;
  label: string;
}

export interface SaveMcpeTrackPayload {
  soundId: string;
  title: string;
  soundCategory: 'music' | 'record';
  fileName: string;
  oggBytes: Uint8Array;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number;
}

export interface MusicTrackMeta {
  slot: MusicSlotId;
  fileName: string;
  relativePath: string;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  loop: boolean;
  volume: number;
  updatedAt: number;
}

export interface ProjectRecord {
  id: string;
  name: string;
  dirPath: string;
  createdAt: number;
  updatedAt: number;
  guiConfig: GuiConfig;
  musicChoice: 'pending' | 'replace' | 'keep';
  tracks: MusicTrackMeta[];
  lastExportPath?: string;
  lastErrorCount: number;
  lastWarningCount: number;
  iconDataUrl?: string;
}

export interface ScanIssue {
  id: string;
  ruleId: string;
  severity: ErrorSeverity;
  file: string;
  line: number;
  title: string;
  explanation: string;
  steps: string[];
  snippet?: string;
  autoFixable: boolean;
  fixDescription?: string;
}

export interface ScanReport {
  targetPath: string;
  targetLabel: string;
  scannedFiles: number;
  scannedAt: number;
  isArchive: boolean;
  issues: ScanIssue[];
}

export interface FixResult {
  appliedCount: number;
  undoId: string | null;
  changedFiles: string[];
  details: string[];
}

export interface ActivityItem {
  id: string;
  title: string;
  detail: string;
  mode: ModeId;
  aiTag?: 'API' | 'Antigravity' | 'Local';
  timestamp: number;
}

export interface DashboardStats {
  projectCount: number;
  guiCreatedCount: number;
  musicEditedCount: number;
  errorsFixedCount: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  level: 'info' | 'success' | 'warning' | 'error';
  timestamp: number;
  read: boolean;
}

export interface UserProfile {
  name: string;
  role: string;
  signedIn: boolean;
}

export interface MinecraftInstallProfile {
  id: string;
  label: string;
  sublabel: string;
  edition: 'bedrock-gdk' | 'bedrock-uwp' | 'bedrock-preview' | 'custom';
  packsBaseDir: string;
  worldsBaseDir: string;
  exists: boolean;
  isRecommended: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  language: AppLanguage;
  sidebarCollapsed: boolean;
  selectedProfileId: string;
  customMinecraftPath: string;
  useDevFolders: boolean;
  profile: UserProfile;
  ai: AIProviderConfig;
}

export interface AppStateSnapshot {
  version: string;
  settings: AppSettings;
  projects: ProjectRecord[];
  stats: DashboardStats;
  activities: ActivityItem[];
  notifications: NotificationItem[];
  profiles: MinecraftInstallProfile[];
  activeProfile: MinecraftInstallProfile;
  resourcePacksDir: string;
}

export interface SaveMusicPayload {
  projectId: string;
  slot: MusicSlotId;
  slots?: MusicSlotId[];
  previousSlot?: MusicSlotId;
  fileName: string;
  oggBytes: Uint8Array;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  loop: boolean;
  volume: number;
}

export interface ExportGuiPayload {
  projectId?: string;
  config: GuiConfig;
  media?: GuiMediaPayload;
  format: 'mcpack' | 'folder' | 'install_minecraft';
}

export interface ExportGuiResult {
  project: ProjectRecord;
  outputPath: string;
  fileCount: number;
  bytesWritten: number;
}

export interface PickedAudioFile {
  path: string;
  name: string;
  size: number;
  bytes: Uint8Array;
}

export interface InstalledPackEntry {
  name: string;
  dirPath: string;
  description: string;
  version: string;
  packType: 'resource' | 'behavior';
  isNomeDesu: boolean;
  updatedAt: number;
  iconDataUrl?: string;
}

export interface AIChatSendPayload {
  provider: AIProviderId;
  prompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  attachments: ChatAttachment[];
  contextSummary?: string;
  targetDir?: string;
  targetLabel?: string;
  focusFiles?: string[];
}

export interface AIChatResponse {
  ok: boolean;
  provider: AIProviderId;
  content: string;
  error?: string;
  modelUsed?: string;
  effortUsed?: AIEffortLevel;
  editTargetDir?: string;
  editTargetLabel?: string;
  proposedEdits?: AIProposedFileEdit[];
  inspectedFiles?: string[];
}

export interface PeaddedApi {
  windowMinimize(): void;
  windowMaximize(): void;
  windowClose(): void;

  getAppState(): Promise<AppStateSnapshot>;
  updateSettings(patch: Partial<Omit<AppSettings, 'ai'>>): Promise<AppStateSnapshot>;
  updateAIConfig(patch: AIProviderConfigPatch): Promise<AppStateSnapshot>;
  markNotificationsRead(): Promise<AppStateSnapshot>;
  clearHistory(): Promise<AppStateSnapshot>;

  saveGuiProject(
    projectId: string | undefined,
    config: GuiConfig,
    media?: GuiMediaPayload,
  ): Promise<{ project: ProjectRecord; state: AppStateSnapshot }>;
  loadGuiProjectMedia(projectId: string): Promise<LoadedGuiProjectMedia>;
  exportGuiProject(payload: ExportGuiPayload): Promise<{ result: ExportGuiResult; state: AppStateSnapshot }>;
  setProjectIcon(projectId: string, iconDataUrl: string | null): Promise<AppStateSnapshot>;
  deleteProject(projectId: string, permanent?: boolean): Promise<AppStateSnapshot>;
  deleteInstalledPack(
    dirPath: string,
    permanent?: boolean,
  ): Promise<{ deleted: boolean; state: AppStateSnapshot }>;
  importPackToProjects(): Promise<{ project: ProjectRecord | null; state: AppStateSnapshot }>;
  installMcpackFile(filePath?: string): Promise<{ installedPath: string | null; packName?: string; state: AppStateSnapshot }>;
  listInstalledPacks(): Promise<InstalledPackEntry[]>;

  setProjectMusicChoice(projectId: string, choice: 'replace' | 'keep'): Promise<AppStateSnapshot>;
  pickAudioFile(): Promise<PickedAudioFile | null>;
  saveProjectMusic(payload: SaveMusicPayload): Promise<{ project: ProjectRecord; state: AppStateSnapshot }>;
  readProjectMusicAudio(projectId: string, slot: MusicSlotId): Promise<Uint8Array | null>;
  removeProjectMusic(projectId: string, slot: MusicSlotId): Promise<AppStateSnapshot>;

  getMcpeMusicState(): Promise<McpeMusicState>;
  getDiscTextures(): Promise<Record<string, string>>;
  setMcpeMusicPackInfo(
    packName: string,
    packDescription?: string,
  ): Promise<{ musicState: McpeMusicState; state: AppStateSnapshot }>;
  getMcpeVanillaTracks(soundId: string): Promise<VanillaMusicTrackOption[]>;
  readMcpeVanillaAudio(soundPath: string): Promise<Uint8Array | null>;
  setMcpeMusicIcon(iconDataUrl: string | null): Promise<{ musicState: McpeMusicState; state: AppStateSnapshot }>;
  saveMcpeMusicTrack(payload: SaveMcpeTrackPayload): Promise<{ musicState: McpeMusicState; state: AppStateSnapshot }>;
  resetMcpeMusicTrack(soundId: string): Promise<{ musicState: McpeMusicState; state: AppStateSnapshot }>;
  resetAllMcpeMusic(): Promise<{ undoId: string | null; musicState: McpeMusicState; state: AppStateSnapshot }>;
  undoResetMcpeMusic(undoId: string): Promise<{ restoredCount: number; musicState: McpeMusicState; state: AppStateSnapshot }>;
  readMcpeTrackAudio(soundId: string): Promise<Uint8Array | null>;
  exportMcpeMusicPack(format: 'mcpack' | 'install_minecraft'): Promise<{ outputPath: string; trackCount: number; musicState: McpeMusicState; state: AppStateSnapshot }>;
  uninstallMcpeMusicPack(): Promise<{ removed: boolean; musicState: McpeMusicState; state: AppStateSnapshot }>;
  deleteMcpeMusicProject(
    permanent?: boolean,
  ): Promise<{ removed: boolean; musicState: McpeMusicState; state: AppStateSnapshot }>;
  addCustomMcpeSoundId(soundId: string): Promise<McpeMusicState>;

  getVanillaGameData(): Promise<VanillaGameDataSnapshot>;
  readVanillaUiFile(relPath: string): Promise<{ relPath: string; content: string } | null>;

  scanTarget(targetPath: string, label?: string): Promise<ScanReport>;
  pickScanTarget(kind: 'folder' | 'mcpack'): Promise<string | null>;
  applyAutoFixes(targetPath: string, issueIds?: string[]): Promise<{ fixResult: FixResult; report: ScanReport; state: AppStateSnapshot }>;
  undoAutoFixes(undoId: string, targetPath: string): Promise<{ restoredCount: number; report: ScanReport; state: AppStateSnapshot }>;
  getContentLogStatus(): Promise<ContentLogStatus>;
  enableContentLog(): Promise<ContentLogStatus>;
  readContentLogFile(filePath?: string): Promise<{ filePath: string; entries: GameLogEntry[] } | null>;
  pickContentLogFile(): Promise<string | null>;

  aiCheckStatus(provider?: AIProviderId): Promise<AIStatus>;
  aiTestConnection(provider: AIProviderId): Promise<AIStatus>;
  aiSendMessage(payload: AIChatSendPayload): Promise<{ response: AIChatResponse; state: AppStateSnapshot }>;
  aiApplyFileEdits(
    targetDir: string,
    edits: Array<{ relPath: string; action: AIFileEditAction; content: string }>,
  ): Promise<{ result: AIAppliedEditResult; state: AppStateSnapshot }>;
  aiUndoFileEdits(
    undoId: string,
    targetDir: string,
  ): Promise<{ restoredCount: number; report?: ScanReport; state: AppStateSnapshot }>;
  aiPickTargetFolder(): Promise<string | null>;
  pickChatAttachments(): Promise<ChatAttachment[]>;

  pickMinecraftFolder(): Promise<string | null>;
  openPath(targetPath: string): Promise<void>;
  onExternalFiles(callback: (files: string[]) => void): () => void;
}
