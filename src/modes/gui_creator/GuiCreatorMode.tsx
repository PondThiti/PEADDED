import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Film,
  FolderOutput,
  Grid,
  ImagePlus,
  Layers,
  Loader2,
  Magnet,
  Monitor,
  Move,
  Music,
  PackageCheck,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  createDefaultScreenLayout,
  createDefaultScreenLayouts,
  getDefaultGridDims,
  getScreenMeta,
  getWidgetLocalizedButtons,
  getWidgetLocalizedLabel,
  getWidgetLocalizedSubtitle,
  getWidgetLocalizedText,
  GUI_BUTTON_ACTIONS,
  GUI_SCREEN_CATALOG,
  GUI_SCREEN_CATEGORIES,
  mergeScreenLayouts,
  type GuiButtonActionId,
  type GuiButtonItem,
  type GuiScreenCategory,
  type GuiScreenId,
  type GuiScreenLayout,
  type GuiWidgetKind,
  type GuiWidgetLayout,
} from '../../shared/guiScreens';
import { ANIME_PRESET_META, pickText, tr } from '../../shared/i18n';
import type {
  AppLanguage,
  AvatarFrameStyle,
  AvatarNamePosition,
  BgLoopMode,
  CustomFontEntry,
  CustomVanillaUiOverride,
  GuiButtonStyle,
  GuiConfig,
  GuiMediaPayload,
  GuiTextAlign,
  GuiTextDirection,
  LoadingLogoMode,
  ModeId,
  NomeDesuFontType,
  OverlayFitMode,
  ProjectRecord,
  VanillaGameDataSnapshot,
} from '../../shared/types';
import {
  extractAndValidateGreenScreen,
  extractBackgroundMedia,
  MAX_BG_MEDIA_FRAMES,
  MAX_FRAME_DURATION_SEC,
  MAX_PRESET_FRAMES,
  MIN_FRAME_DURATION_SEC,
  normalizePackIconFile,
  rekeyGreenScreenFrames,
  type RawFrameBuffer,
} from '../../renderer/utils/mediaProcessor';
import { NomeDesuLivePreview } from './NomeDesuLivePreview';
import { VanillaUiLibraryModal } from './VanillaUiLibraryModal';

interface GuiCreatorModeProps {
  lang: AppLanguage;
  activeProject: ProjectRecord | null;
  onProjectSaved: (project: ProjectRecord) => void;
  onStateRefresh: (state: Awaited<ReturnType<typeof window.peadded.getAppState>>) => void;
  onNavigate: (mode: ModeId) => void;
  onToast: (msg: string) => void;
}

const DEFAULT_CONFIG: GuiConfig = {
  packName: 'My GrangGlamTud Anime UI',
  description: 'Custom GrangGlamTud Studio resource pack built with PEADDED v0.3.9',
  author: 'PEADDED Creator',
  version: [1, 0, 0],
  minEngineVersion: [1, 17, 0],
  animePreset: 'sakura_drift',
  useBackgroundAnimation: true,
  frameDuration: 0.04,
  frameCount: 12,
  accentHex: '#3b82f6',
  buttonStyle: 'glass',
  gradientAlpha: 0.78,
  blackOverlayAlpha: 0.65,
  useGradientRenderer: true,
  fontType: 'smooth',
  hideEnchantedText: true,
  enableChunkPosition: true,
  enableHighlightItems: true,
  showBackButtonLabel: true,
  hasCustomPackIcon: false,
  bgMediaType: 'preset',
  bgLoopMode: 'crossfade',
  uniformGridSlotSize: 18,
  uniformGridSlotGap: 2,
  customAnimEnabled: false,
  customAnimFrameDuration: 0.05,
  customAnimFit: 'contain',
  chromaKeyThreshold: 0.44,
  chromaKeySmoothness: 0.12,
  customFonts: [],
  defaultTextAlign: 'left',
  defaultTextDirection: 'ltr',
  loadingLogoMode: 'default',
  loadingLogoText: 'MINECRAFT',
  loadingLogoColor: '#ffffff',
  loadingLogoAlign: 'center',
  loadingLogoFontScale: 2.2,
  hasCustomLoadingLogo: false,
  customUiOverrides: {},
  screens: createDefaultScreenLayouts(),
};

const ACCENT_SWATCHES = ['#3b82f6', '#8b5cf6', '#22c55e', '#f59e0b', '#ef4444', '#e2e8f0'];

const BEDROCK_FONTS: Array<{ id: NomeDesuFontType; labelTh: string; labelEn: string }> = [
  { id: 'smooth', labelTh: 'Smooth (คมชัด ทันสมัย · รองรับภาษาไทย)', labelEn: 'Smooth (Modern Clean · Unicode/Thai)' },
  { id: 'default', labelTh: 'Default (ฟอนต์พิกเซล Minecraft ดั้งเดิม)', labelEn: 'Default (Classic Minecraft Pixel)' },
  { id: 'MinecraftTen', labelTh: 'MinecraftTen (หัวข้อหนาเด่น + ตัวหนังสือ Smooth)', labelEn: 'MinecraftTen (Bold Title + Smooth Body)' },
];

const BUTTON_STYLES: Array<{ id: GuiButtonStyle; labelTh: string; labelEn: string }> = [
  { id: 'glass', labelTh: 'กระจกเข้ม + ขอบสี (ตามพรีวิว)', labelEn: 'Dark Glass + Accent Border' },
  { id: 'solid', labelTh: 'ปุ่มสีสดมีมิติ (สไตล์ Solo Leveling)', labelEn: 'Vivid Solid Bevel (Solo Leveling)' },
  { id: 'minimal', labelTh: 'แถบโปร่งใสเรียบหรู (Minimal)', labelEn: 'Minimal Transparent Bar' },
];

const TEXT_ALIGNABLE_KINDS = new Set<GuiWidgetKind>([
  'title',
  'logo',
  'button_group',
  'panel',
  'settings_list',
  'badge',
  'coords',
  'avatar',
  'grid',
  'chat_box',
  'input_bar',
]);

function FreeNumberInput({
  value,
  min,
  max,
  step = 1,
  integer = false,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  integer?: boolean;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(String(value));
    }
  }, [value]);

  const clampVal = (n: number) => {
    const rounded = integer ? Math.round(n) : Math.round(n * 10) / 10;
    return Math.max(min, Math.min(max, rounded));
  };

  return (
    <input
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      className="input"
      value={draft}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '' || raw === '-' || raw === '.') return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          onCommit(clampVal(parsed));
        }
      }}
      onBlur={() => {
        focusedRef.current = false;
        const parsed = Number(draft);
        if (draft.trim() === '' || !Number.isFinite(parsed)) {
          setDraft(String(value));
        } else {
          const clamped = clampVal(parsed);
          setDraft(String(clamped));
          onCommit(clamped);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          const next = clampVal(value + step);
          setDraft(String(next));
          onCommit(next);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          const next = clampVal(value - step);
          setDraft(String(next));
          onCommit(next);
        }
      }}
    />
  );
}

function normalizeUiFontChoice(
  raw?: NomeDesuFontType,
  customFonts?: CustomFontEntry[],
): NomeDesuFontType {
  if (raw && customFonts?.some((f) => f.fontName === raw)) return raw;
  if (raw === 'default' || raw === 'ComicRelief') return 'default';
  if (raw === 'MinecraftTen' || raw === 'SamsungOne700') return 'MinecraftTen';
  return 'smooth';
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function normalizeLoadingLogoFile(file: File, lang: AppLanguage): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error(tr(lang, 'ไม่สามารถอ่านไฟล์รูปโลโก้ได้', 'Could not decode logo image')));
      el.src = url;
    });
    const maxW = 1024;
    const maxH = 512;
    const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth), maxH / Math.max(1, img.naturalHeight));
    const w = Math.max(16, Math.round(img.naturalWidth * scale));
    const h = Math.max(16, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function parseVersionString(
  raw: string,
  fallback: [number, number, number],
): [number, number, number] {
  const parts = raw
    .trim()
    .split('.')
    .map((s) => Number.parseInt(s, 10));
  if (parts.length >= 1 && parts.every((n) => Number.isFinite(n) && n >= 0)) {
    return [parts[0] ?? fallback[0], parts[1] ?? 0, parts[2] ?? 0];
  }
  return fallback;
}

function formatFrameSpeed(durationSec: number): string {
  const safe = Math.max(
    MIN_FRAME_DURATION_SEC,
    Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0.04,
  );
  const fps = 1 / safe;
  const fpsText = fps >= 10 ? `${Math.round(fps)}` : `${Number(fps.toFixed(1))}`;
  const durText = safe.toFixed(3).replace(/0$/, '');
  return `${durText}s (${fpsText} FPS)`;
}

function computeSpeedSliderMax(currentDuration: number, autoDuration?: number): number {
  const peak = Math.max(currentDuration || 0.04, autoDuration || 0.04);
  if (peak <= 0.3) return 0.4;
  return Math.min(MAX_FRAME_DURATION_SEC, Number((Math.ceil(peak * 5) / 5 + 0.1).toFixed(2)));
}

function hydrateConfig(raw?: GuiConfig): GuiConfig {
  const base = raw || DEFAULT_CONFIG;
  return {
    ...DEFAULT_CONFIG,
    ...base,
    customFonts: Array.isArray(base.customFonts) ? base.customFonts : [],
    customUiOverrides: base.customUiOverrides ? { ...base.customUiOverrides } : {},
    screens: mergeScreenLayouts(base.screens),
  };
}

export function GuiCreatorMode({
  lang,
  activeProject,
  onProjectSaved,
  onStateRefresh,
  onNavigate,
  onToast,
}: GuiCreatorModeProps) {
  const [config, setConfig] = useState<GuiConfig>(() => hydrateConfig(activeProject?.guiConfig));
  const [versionInput, setVersionInput] = useState<string>(
    () => (activeProject?.guiConfig?.version || DEFAULT_CONFIG.version).join('.'),
  );
  const [activeScreenId, setActiveScreenId] = useState<GuiScreenId>('start_screen');
  const [screenCategory, setScreenCategory] = useState<GuiScreenCategory | 'all'>('all');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>('main_buttons');
  const [inspectorTab, setInspectorTab] = useState<'layout' | 'theme'>('layout');
  const [showGrid, setShowGrid] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [undoStack, setUndoStack] = useState<Array<Record<GuiScreenId, GuiScreenLayout>>>([]);
  const [busy, setBusy] = useState(false);
  const [lastExportPath, setLastExportPath] = useState<string | null>(
    activeProject?.lastExportPath || null,
  );

  // Vanilla Minecraft Bedrock data (real settings catalog, 189+ UI files, official title.png)
  const [vanillaGameData, setVanillaGameData] = useState<VanillaGameDataSnapshot | null>(null);
  const [activeSettingsCatId, setActiveSettingsCatId] = useState<string>('');
  const [showVanillaLibrary, setShowVanillaLibrary] = useState(false);

  // Loaded / uploaded media state (kept out of persisted JSON store for low RAM & fast load)
  const [packIconPreview, setPackIconPreview] = useState<string | undefined>(
    activeProject?.iconDataUrl,
  );
  const [packIconDirty, setPackIconDirty] = useState<'unchanged' | 'set' | 'reset'>('unchanged');

  const [loadingLogoPreview, setLoadingLogoPreview] = useState<string | undefined>(undefined);
  const [loadingLogoDirty, setLoadingLogoDirty] = useState<'unchanged' | 'set' | 'reset'>('unchanged');

  const [customFontUrls, setCustomFontUrls] = useState<Record<string, string>>({});
  const [pendingFontFiles, setPendingFontFiles] = useState<Array<{ fileName: string; base64: string }>>([]);
  const [removedFontFiles, setRemovedFontFiles] = useState<string[]>([]);

  const [bgStaticUrl, setBgStaticUrl] = useState<string | undefined>(undefined);
  const [bgFrameUrls, setBgFrameUrls] = useState<string[]>([]);
  const [bgMediaDirty, setBgMediaDirty] = useState(false);
  const [processingBg, setProcessingBg] = useState(false);
  const bgSourceFileRef = useRef<File | null>(null);
  const bgExtractSeqRef = useRef(0);
  const bgReextractTimerRef = useRef<number | null>(null);

  const [animOverlayUrls, setAnimOverlayUrls] = useState<string[]>([]);
  const [animOverlayDirty, setAnimOverlayDirty] = useState(false);
  const [processingAnim, setProcessingAnim] = useState(false);
  const [greenScreenError, setGreenScreenError] = useState<string | null>(null);
  const [greenScreenPercent, setGreenScreenPercent] = useState<number | null>(null);
  const rawGreenFramesRef = useRef<RawFrameBuffer[]>([]);

  useEffect(() => {
    let cancelled = false;
    void window.peadded
      .getVanillaGameData()
      .then((data) => {
        if (cancelled) return;
        setVanillaGameData(data);
        if (data.settingsCatalog.length > 0) {
          setActiveSettingsCatId((prev) => prev || data.settingsCatalog[0].id);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (bgReextractTimerRef.current !== null) {
        window.clearTimeout(bgReextractTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (bgReextractTimerRef.current !== null) {
      window.clearTimeout(bgReextractTimerRef.current);
      bgReextractTimerRef.current = null;
    }
    bgExtractSeqRef.current += 1;
    bgSourceFileRef.current = null;
    setProcessingBg(false);
    const hydrated = hydrateConfig(activeProject?.guiConfig);
    setConfig(hydrated);
    setVersionInput(hydrated.version.join('.'));
    setLastExportPath(activeProject?.lastExportPath || null);
    setUndoStack([]);
    setPackIconPreview(activeProject?.iconDataUrl);
    setPackIconDirty('unchanged');
    setLoadingLogoPreview(undefined);
    setLoadingLogoDirty('unchanged');
    setCustomFontUrls({});
    setPendingFontFiles([]);
    setRemovedFontFiles([]);
    setBgMediaDirty(false);
    setAnimOverlayDirty(false);
    setGreenScreenError(null);
    setGreenScreenPercent(null);
    rawGreenFramesRef.current = [];

    if (activeProject?.id) {
      const targetProjectId = activeProject.id;
      void window.peadded.loadGuiProjectMedia(targetProjectId).then((loaded) => {
        if (loaded.packIconDataUrl) setPackIconPreview(loaded.packIconDataUrl);
        if (loaded.loadingLogoDataUrl) setLoadingLogoPreview(loaded.loadingLogoDataUrl);
        if (loaded.customFontDataUrls) setCustomFontUrls(loaded.customFontDataUrls);
        setBgStaticUrl(loaded.bgStaticDataUrl);
        setBgFrameUrls(loaded.bgFramesDataUrls);
        setAnimOverlayUrls(loaded.animOverlayFramesDataUrls);
        if (loaded.bgFramesDataUrls.length >= 2) {
          setConfig((prev) => {
            if (prev.bgMediaType !== 'video' && prev.bgMediaType !== 'gif') return prev;
            if (
              prev.frameCount === loaded.bgFramesDataUrls.length &&
              prev.bgMediaFrameCount === loaded.bgFramesDataUrls.length
            ) {
              return prev;
            }
            return {
              ...prev,
              frameCount: loaded.bgFramesDataUrls.length,
              bgMediaFrameCount: loaded.bgFramesDataUrls.length,
            };
          });
        }
      });
    } else {
      setBgStaticUrl(undefined);
      setBgFrameUrls([]);
      setAnimOverlayUrls([]);
    }
  }, [activeProject?.id]);

  const screens = useMemo(() => mergeScreenLayouts(config.screens, lang), [config.screens, lang]);
  const currentScreenMeta = getScreenMeta(activeScreenId);
  const currentScreen = screens[activeScreenId];
  const currentWidgets = Object.values(currentScreen.widgets);
  const selectedWidget = selectedWidgetId ? currentScreen.widgets[selectedWidgetId] || null : null;

  const patch = (next: Partial<GuiConfig>) => {
    setConfig((prev) => ({ ...prev, ...next }));
  };

  const pushUndoSnapshot = () => {
    const snap = JSON.parse(JSON.stringify(screens)) as Record<GuiScreenId, GuiScreenLayout>;
    setUndoStack((prev) => [...prev.slice(-19), snap]);
  };

  const handleUndoLayout = () => {
    if (undoStack.length === 0) return;
    const prevSnap = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    patch({ screens: prevSnap });
    onToast(tr(lang, 'ย้อนกลับตำแหน่งก่อนหน้าแล้ว', 'Reverted to previous layout'));
  };

  const updateCurrentScreen = (nextPart: Partial<GuiScreenLayout>, recordUndo = false) => {
    if (recordUndo) pushUndoSnapshot();
    const updatedScreens: Record<GuiScreenId, GuiScreenLayout> = {
      ...screens,
      [activeScreenId]: {
        ...currentScreen,
        ...nextPart,
      },
    };
    patch({ screens: updatedScreens });
  };

  const updateWidget = (
    widgetId: string,
    widgetPatch: Partial<GuiWidgetLayout>,
    recordUndo = false,
  ) => {
    const target = currentScreen.widgets[widgetId];
    if (!target) return;
    if (recordUndo) pushUndoSnapshot();
    const updatedScreens: Record<GuiScreenId, GuiScreenLayout> = {
      ...screens,
      [activeScreenId]: {
        ...currentScreen,
        widgets: {
          ...currentScreen.widgets,
          [widgetId]: { ...target, ...widgetPatch },
        },
      },
    };
    patch({ screens: updatedScreens });
  };

  const updateWidgetButtons = (widgetId: string, nextButtons: GuiButtonItem[], recordUndo = false) => {
    updateWidget(
      widgetId,
      {
        buttons: nextButtons,
        text: nextButtons.map((b) => b.label).join('|'),
      },
      recordUndo,
    );
  };

  const handleSelectScreen = (nextId: GuiScreenId) => {
    setActiveScreenId(nextId);
    const firstWidget = getScreenMeta(nextId).defaultWidgets[0]?.id || null;
    setSelectedWidgetId(firstWidget);
  };

  const handleResetWidget = () => {
    if (!selectedWidgetId) return;
    const defLayout = createDefaultScreenLayout(activeScreenId, lang);
    const defWidget = defLayout.widgets[selectedWidgetId];
    if (!defWidget) return;
    updateWidget(selectedWidgetId, { ...defWidget }, true);
    onToast(
      tr(
        lang,
        `รีเซ็ตตำแหน่ง "${getWidgetLocalizedLabel(activeScreenId, defWidget, lang)}" แล้ว`,
        `Reset "${getWidgetLocalizedLabel(activeScreenId, defWidget, lang)}"`,
      ),
    );
  };

  const handleResetScreen = () => {
    pushUndoSnapshot();
    const updatedScreens: Record<GuiScreenId, GuiScreenLayout> = {
      ...screens,
      [activeScreenId]: createDefaultScreenLayout(activeScreenId, lang),
    };
    patch({ screens: updatedScreens });
    onToast(
      tr(
        lang,
        `รีเซ็ตหน้า ${pickText(lang, currentScreenMeta.shortLabel)} เป็นค่าเริ่มต้นแล้ว`,
        `Reset ${pickText(lang, currentScreenMeta.shortLabel)} screen to defaults`,
      ),
    );
  };

  const handleUploadPackIcon = async (file?: File) => {
    if (!file) return;
    try {
      const normalized = await normalizePackIconFile(file, lang);
      setPackIconPreview(normalized);
      setPackIconDirty('set');
      patch({ hasCustomPackIcon: true });
      onToast(tr(lang, 'อัปโหลดรูปโปรเจกต์แล้ว (กดบันทึกเพื่อเขียนลงแพ็ก)', 'Project icon loaded (click Save to apply)'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'อ่านรูปไม่สำเร็จ', 'Failed to read image'));
    }
  };

  const handleResetPackIcon = () => {
    setPackIconPreview(undefined);
    setPackIconDirty('reset');
    patch({ hasCustomPackIcon: false });
  };

  const handleUploadBgMedia = async (file?: File) => {
    if (!file) return;
    if (bgReextractTimerRef.current !== null) {
      window.clearTimeout(bgReextractTimerRef.current);
      bgReextractTimerRef.current = null;
    }
    const seq = ++bgExtractSeqRef.current;
    setProcessingBg(true);
    try {
      const loopMode: BgLoopMode = config.bgLoopMode || 'crossfade';
      const extracted = await extractBackgroundMedia(file, lang, undefined, loopMode);
      if (seq !== bgExtractSeqRef.current) return;
      const isAnimated = extracted.mediaType === 'video' || extracted.mediaType === 'gif';
      bgSourceFileRef.current = isAnimated ? file : null;
      setBgStaticUrl(extracted.staticDataUrl);
      setBgFrameUrls(extracted.framesDataUrls);
      setBgMediaDirty(true);
      setConfig((prev) => ({
        ...prev,
        bgMediaType: extracted.mediaType,
        bgMediaName: file.name,
        bgMediaFrameCount: extracted.extractedFrameCount,
        bgMediaSourceFrameCount: extracted.sourceFrameCount,
        bgMediaDurationSec: extracted.sourceDurationSec,
        bgMediaSourceFps: extracted.sourceFps,
        bgMediaAutoFrameDuration: isAnimated ? extracted.suggestedFrameDuration : undefined,
        bgMediaAutoFrameCount: isAnimated ? extracted.extractedFrameCount : undefined,
        useBackgroundAnimation: isAnimated,
        ...(isAnimated
          ? {
              frameCount: extracted.extractedFrameCount,
              frameDuration: extracted.suggestedFrameDuration,
            }
          : {}),
      }));
      onToast(
        tr(
          lang,
          extracted.mediaType === 'image'
            ? `เพิ่มรูปพื้นหลัง "${file.name}" แล้ว`
            : `ปรับความเร็วและจำนวนเฟรมตาม ${extracted.mediaType.toUpperCase()} "${file.name}" แล้ว (${extracted.extractedFrameCount} เฟรม · ${formatFrameSpeed(extracted.suggestedFrameDuration)})`,
          extracted.mediaType === 'image'
            ? `Loaded background image "${file.name}"`
            : `Auto-matched ${extracted.mediaType.toUpperCase()} "${file.name}" (${extracted.extractedFrameCount} frames · ${formatFrameSpeed(extracted.suggestedFrameDuration)})`,
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'อ่านไฟล์สื่อไม่สำเร็จ', 'Failed to load media'));
    } finally {
      if (seq === bgExtractSeqRef.current) {
        setProcessingBg(false);
      }
    }
  };

  const handleReextractBgFrameCount = async (
    targetCount?: number,
    notify = false,
    overrideLoopMode?: BgLoopMode,
  ) => {
    const sourceFile = bgSourceFileRef.current;
    if (!sourceFile) return;
    const seq = ++bgExtractSeqRef.current;
    setProcessingBg(true);
    try {
      const loopMode: BgLoopMode = overrideLoopMode || config.bgLoopMode || 'crossfade';
      const extracted = await extractBackgroundMedia(sourceFile, lang, targetCount, loopMode);
      if (seq !== bgExtractSeqRef.current) return;
      const isAnimated = extracted.mediaType === 'video' || extracted.mediaType === 'gif';
      setBgStaticUrl(extracted.staticDataUrl);
      setBgFrameUrls(extracted.framesDataUrls);
      setBgMediaDirty(true);
      setConfig((prev) => ({
        ...prev,
        bgMediaFrameCount: extracted.extractedFrameCount,
        bgMediaSourceFrameCount: extracted.sourceFrameCount,
        bgMediaDurationSec: extracted.sourceDurationSec,
        bgMediaSourceFps: extracted.sourceFps,
        ...(isAnimated
          ? {
              bgMediaAutoFrameDuration: extracted.suggestedFrameDuration,
              ...(targetCount === undefined
                ? { bgMediaAutoFrameCount: extracted.extractedFrameCount }
                : {}),
            }
          : {}),
        frameCount: extracted.extractedFrameCount,
        frameDuration: extracted.suggestedFrameDuration,
      }));
      if (notify) {
        onToast(
          tr(
            lang,
            `ซิงก์ตามไฟล์ต้นฉบับแล้ว (${extracted.extractedFrameCount} เฟรม · ${formatFrameSpeed(extracted.suggestedFrameDuration)})`,
            `Synced to source media (${extracted.extractedFrameCount} frames · ${formatFrameSpeed(extracted.suggestedFrameDuration)})`,
          ),
        );
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'ดึงเฟรมใหม่ไม่สำเร็จ', 'Failed to re-extract frames'));
    } finally {
      if (seq === bgExtractSeqRef.current) {
        setProcessingBg(false);
      }
    }
  };

  const handlePackFrameCountChange = (nextCount: number) => {
    const activeBgType = config.bgMediaType || 'preset';
    if (activeBgType === 'video' || activeBgType === 'gif') {
      if (!bgSourceFileRef.current) return;
      patch({ frameCount: nextCount });
      if (bgReextractTimerRef.current !== null) {
        window.clearTimeout(bgReextractTimerRef.current);
      }
      bgReextractTimerRef.current = window.setTimeout(() => {
        bgReextractTimerRef.current = null;
        void handleReextractBgFrameCount(nextCount);
      }, 320);
      return;
    }
    patch({ frameCount: nextCount });
  };

  const handleResetBgSpeedToFile = () => {
    if (config.bgMediaAutoFrameDuration) {
      patch({ frameDuration: config.bgMediaAutoFrameDuration });
      onToast(
        tr(
          lang,
          `รีเซ็ตความเร็วตามไฟล์แล้ว (${formatFrameSpeed(config.bgMediaAutoFrameDuration)})`,
          `Reset speed to source media (${formatFrameSpeed(config.bgMediaAutoFrameDuration)})`,
        ),
      );
    }
  };

  const handleResetBgCountToFile = () => {
    if (bgReextractTimerRef.current !== null) {
      window.clearTimeout(bgReextractTimerRef.current);
      bgReextractTimerRef.current = null;
    }
    if (bgSourceFileRef.current) {
      void handleReextractBgFrameCount(undefined, true);
    }
  };

  const handleBgLoopModeChange = (nextMode: BgLoopMode) => {
    patch({ bgLoopMode: nextMode });
    if (config.bgMediaType === 'video' && bgSourceFileRef.current) {
      if (bgReextractTimerRef.current !== null) {
        window.clearTimeout(bgReextractTimerRef.current);
        bgReextractTimerRef.current = null;
      }
      void handleReextractBgFrameCount(undefined, false, nextMode);
    }
  };

  const handleClearBgMedia = () => {
    if (bgReextractTimerRef.current !== null) {
      window.clearTimeout(bgReextractTimerRef.current);
      bgReextractTimerRef.current = null;
    }
    bgExtractSeqRef.current += 1;
    bgSourceFileRef.current = null;
    setProcessingBg(false);
    setBgStaticUrl(undefined);
    setBgFrameUrls([]);
    setBgMediaDirty(true);
    setConfig((prev) => {
      const wasAnimatedMedia = prev.bgMediaType === 'video' || prev.bgMediaType === 'gif';
      return {
        ...prev,
        bgMediaType: 'preset',
        bgMediaName: undefined,
        bgMediaFrameCount: undefined,
        bgMediaSourceFrameCount: undefined,
        bgMediaDurationSec: undefined,
        bgMediaSourceFps: undefined,
        bgMediaAutoFrameDuration: undefined,
        bgMediaAutoFrameCount: undefined,
        customBgDataUrl: undefined,
        useBackgroundAnimation: prev.animePreset !== 'static_custom',
        ...(wasAnimatedMedia
          ? {
              frameCount: DEFAULT_CONFIG.frameCount,
              frameDuration: DEFAULT_CONFIG.frameDuration,
            }
          : {}),
      };
    });
  };

  const handleUploadGreenScreenAnim = async (file?: File) => {
    if (!file) return;
    setProcessingAnim(true);
    setGreenScreenError(null);
    try {
      const thresh = config.chromaKeyThreshold ?? 0.44;
      const smooth = config.chromaKeySmoothness ?? 0.12;
      const result = await extractAndValidateGreenScreen(file, thresh, smooth, lang);
      rawGreenFramesRef.current = result.rawFrames;
      setAnimOverlayUrls(result.keyedDataUrls);
      setAnimOverlayDirty(true);
      setGreenScreenPercent(result.greenPercent);
      patch({
        customAnimEnabled: true,
        customAnimName: file.name,
        customAnimFrameCount: result.extractedFrameCount,
        customAnimFrameDuration: result.suggestedFrameDuration,
        customAnimSourceFrameCount: result.sourceFrameCount,
        customAnimDurationSec: result.sourceDurationSec,
        customAnimSourceFps: result.sourceFps,
        customAnimAutoFrameDuration: result.suggestedFrameDuration,
      });
      onToast(
        tr(
          lang,
          `ตัดพื้นหลัง Green Screen สำเร็จ (${result.extractedFrameCount} เฟรม · ${formatFrameSpeed(result.suggestedFrameDuration)})`,
          `Green Screen keyed successfully (${result.extractedFrameCount} frames · ${formatFrameSpeed(result.suggestedFrameDuration)})`,
        ),
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : tr(lang, 'ไม่สามารถอ่านอนิเมชัน Green Screen ได้', 'Failed to process Green Screen animation');
      setGreenScreenError(msg);
      onToast(tr(lang, 'ไฟล์นี้ไม่ใช่ Green Screen', 'File is not a Green Screen'));
    } finally {
      setProcessingAnim(false);
    }
  };

  const handleAdjustChromaKey = (nextThreshold: number, nextSmoothness: number) => {
    patch({
      chromaKeyThreshold: nextThreshold,
      chromaKeySmoothness: nextSmoothness,
    });
    if (rawGreenFramesRef.current.length > 0) {
      const rekeyed = rekeyGreenScreenFrames(rawGreenFramesRef.current, nextThreshold, nextSmoothness);
      setAnimOverlayUrls(rekeyed);
      setAnimOverlayDirty(true);
    }
  };

  const handleClearGreenScreenAnim = () => {
    rawGreenFramesRef.current = [];
    setAnimOverlayUrls([]);
    setAnimOverlayDirty(true);
    setGreenScreenError(null);
    setGreenScreenPercent(null);
    patch({
      customAnimEnabled: false,
      customAnimName: undefined,
      customAnimFrameCount: undefined,
      customAnimSourceFrameCount: undefined,
      customAnimDurationSec: undefined,
      customAnimSourceFps: undefined,
      customAnimAutoFrameDuration: undefined,
    });
  };

  const handleUploadLoadingLogo = async (file?: File) => {
    if (!file) return;
    try {
      const normalized = await normalizeLoadingLogoFile(file, lang);
      setLoadingLogoPreview(normalized);
      setLoadingLogoDirty('set');
      patch({
        loadingLogoMode: 'image',
        loadingLogoImageName: file.name,
        hasCustomLoadingLogo: true,
      });
      onToast(
        tr(
          lang,
          `อัปโหลดรูปโลโก้หน้าโหลด "${file.name}" แล้ว`,
          `Loaded loading-screen logo "${file.name}"`,
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'อ่านรูปไม่สำเร็จ', 'Failed to read logo'));
    }
  };

  const handleResetLoadingLogo = () => {
    setLoadingLogoPreview(undefined);
    setLoadingLogoDirty('reset');
    patch({
      loadingLogoMode: 'default',
      loadingLogoImageName: undefined,
      hasCustomLoadingLogo: false,
    });
  };

  const handleImportCustomFont = async (file?: File) => {
    if (!file) return;
    const extMatch = file.name.match(/\.(ttf|otf)$/i);
    if (!extMatch) {
      onToast(tr(lang, 'กรุณาเลือกไฟล์ฟอนต์ .ttf หรือ .otf เท่านั้น', 'Please select a .ttf or .otf font file'));
      return;
    }
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.length < 16) {
        onToast(tr(lang, 'ไฟล์ฟอนต์ว่างหรือไม่ถูกต้อง', 'Font file is empty or invalid'));
        return;
      }
      const ext = extMatch[1].toLowerCase();
      const rawBase = file.name.replace(/\.(ttf|otf)$/i, '');
      const cleanStem = rawBase.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'custom_font';
      const existing = config.customFonts || [];
      let suffix = '';
      let counter = 1;
      while (
        existing.some(
          (f) =>
            f.fileName.toLowerCase() === `${cleanStem}${suffix}.${ext}`.toLowerCase() ||
            f.fontName.toLowerCase() === `custom_${cleanStem}${suffix}`.toLowerCase(),
        )
      ) {
        counter += 1;
        suffix = `_${counter}`;
      }
      const finalFileName = `${cleanStem}${suffix}.${ext}`;
      const finalFontName = `Custom_${cleanStem}${suffix}`.replace(/[^A-Za-z0-9_]/g, '_');
      const base64 = uint8ArrayToBase64(buf);
      const mime = ext === 'otf' ? 'font/otf' : 'font/ttf';
      const dataUrl = `data:${mime};base64,${base64}`;

      const entry: CustomFontEntry = {
        id: `font_${Date.now()}`,
        name: rawBase,
        fileName: finalFileName,
        fontName: finalFontName,
      };

      setCustomFontUrls((prev) => ({ ...prev, [finalFontName]: dataUrl }));
      setPendingFontFiles((prev) => [
        ...prev.filter((f) => f.fileName !== finalFileName),
        { fileName: finalFileName, base64 },
      ]);
      setRemovedFontFiles((prev) => prev.filter((name) => name !== finalFileName));

      patch({
        customFonts: [...existing, entry],
        fontType: finalFontName,
      });
      onToast(
        tr(
          lang,
          `นำเข้าฟอนต์ "${rawBase}" และเปิดใช้งานแล้ว (รองรับในเกมผ่าน font_metadata.json)`,
          `Imported font "${rawBase}" and set as active font`,
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'นำเข้าฟอนต์ไม่สำเร็จ', 'Failed to import font'));
    }
  };

  const handleRemoveCustomFont = (entry: CustomFontEntry) => {
    const nextFonts = (config.customFonts || []).filter((f) => f.id !== entry.id);
    setCustomFontUrls((prev) => {
      const copy = { ...prev };
      delete copy[entry.fontName];
      return copy;
    });
    setPendingFontFiles((prev) => prev.filter((f) => f.fileName !== entry.fileName));
    setRemovedFontFiles((prev) => (prev.includes(entry.fileName) ? prev : [...prev, entry.fileName]));
    patch({
      customFonts: nextFonts,
      ...(config.fontType === entry.fontName ? { fontType: 'smooth' } : {}),
    });
    onToast(tr(lang, `ลบฟอนต์ "${entry.name}" แล้ว`, `Removed font "${entry.name}"`));
  };

  const handleSaveVanillaOverride = (relPath: string, override: CustomVanillaUiOverride) => {
    patch({
      customUiOverrides: {
        ...(config.customUiOverrides || {}),
        [relPath]: override,
      },
    });
  };

  const handleRemoveVanillaOverride = (relPath: string) => {
    const next = { ...(config.customUiOverrides || {}) };
    delete next[relPath];
    patch({ customUiOverrides: next });
  };

  const buildMediaPayload = (): GuiMediaPayload => {
    const payload: GuiMediaPayload = {};
    if (packIconDirty === 'set' && packIconPreview) {
      payload.packIconDataUrl = packIconPreview;
    } else if (packIconDirty === 'reset') {
      payload.packIconDataUrl = null;
    }

    if (loadingLogoDirty === 'set' && loadingLogoPreview) {
      payload.loadingLogoDataUrl = loadingLogoPreview;
    } else if (loadingLogoDirty === 'reset') {
      payload.loadingLogoDataUrl = null;
    }

    if (pendingFontFiles.length > 0) {
      payload.customFontFiles = pendingFontFiles;
    }
    if (removedFontFiles.length > 0) {
      payload.removedFontFiles = removedFontFiles;
    }

    if (bgMediaDirty) {
      if (config.bgMediaType === 'preset') {
        payload.clearBgMedia = true;
      } else if (config.bgMediaType === 'image' && bgStaticUrl) {
        payload.bgStaticDataUrl = bgStaticUrl;
      } else if ((config.bgMediaType === 'video' || config.bgMediaType === 'gif') && bgFrameUrls.length > 0) {
        payload.bgFramesDataUrls = bgFrameUrls;
      }
    }

    if (animOverlayDirty) {
      if (config.customAnimEnabled && animOverlayUrls.length > 0) {
        payload.animOverlayFramesDataUrls = animOverlayUrls;
      } else {
        payload.clearAnimOverlay = true;
      }
    }

    return payload;
  };

  const handleSave = async () => {
    setBusy(true);
    try {
      const payloadConfig: GuiConfig = { ...config, screens };
      const res = await window.peadded.saveGuiProject(
        activeProject?.id,
        payloadConfig,
        buildMediaPayload(),
      );
      setPackIconDirty('unchanged');
      setLoadingLogoDirty('unchanged');
      setPendingFontFiles([]);
      setRemovedFontFiles([]);
      setBgMediaDirty(false);
      setAnimOverlayDirty(false);
      if (res.project.iconDataUrl) setPackIconPreview(res.project.iconDataUrl);
      onProjectSaved(res.project);
      onStateRefresh(res.state);
      onToast(tr(lang, `บันทึกโปรเจกต์ "${res.project.name}" แล้ว`, `Saved project "${res.project.name}"`));
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'บันทึกไม่สำเร็จ', 'Failed to save'));
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format: 'mcpack' | 'folder' | 'install_minecraft') => {
    setBusy(true);
    try {
      const payloadConfig: GuiConfig = { ...config, screens };
      const res = await window.peadded.exportGuiProject({
        projectId: activeProject?.id,
        config: payloadConfig,
        media: buildMediaPayload(),
        format,
      });
      setPackIconDirty('unchanged');
      setLoadingLogoDirty('unchanged');
      setPendingFontFiles([]);
      setRemovedFontFiles([]);
      setBgMediaDirty(false);
      setAnimOverlayDirty(false);
      if (res.result.project.iconDataUrl) setPackIconPreview(res.result.project.iconDataUrl);
      onProjectSaved(res.result.project);
      onStateRefresh(res.state);
      setLastExportPath(res.result.outputPath);
      onToast(
        format === 'install_minecraft'
          ? tr(lang, 'ติดตั้งลง Minecraft แล้ว', 'Installed to Minecraft')
          : tr(
              lang,
              `ส่งออกสำเร็จ (${res.result.fileCount} ไฟล์)`,
              `Exported successfully (${res.result.fileCount} files)`,
            ),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : tr(lang, 'ส่งออกไม่สำเร็จ', 'Export failed');
      if (!msg.includes('ยกเลิก') && !msg.toLowerCase().includes('cancel')) onToast(msg);
    } finally {
      setBusy(false);
    }
  };

  const enabledScreens = GUI_SCREEN_CATALOG.filter((m) => screens[m.id].enabled);
  const filteredScreens = useMemo(
    () =>
      screenCategory === 'all'
        ? GUI_SCREEN_CATALOG
        : GUI_SCREEN_CATALOG.filter((m) => m.category === screenCategory),
    [screenCategory],
  );
  const customFonts = config.customFonts || [];
  const activeCustomOverrides = useMemo(
    () =>
      Object.values(config.customUiOverrides || {}).filter(
        (o) => o && o.enabled && o.jsonText.trim().length > 0,
      ),
    [config.customUiOverrides],
  );
  const bgType = config.bgMediaType || 'preset';
  const isAnimatedBgMedia = bgType === 'video' || bgType === 'gif';
  const isStaticBgImage = bgType === 'image';
  const actionsDisabled = busy || processingBg || processingAnim;
  const bgSpeedSliderMax = isAnimatedBgMedia
    ? computeSpeedSliderMax(config.frameDuration, config.bgMediaAutoFrameDuration)
    : 0.18;
  const bgFrameSliderMax = isAnimatedBgMedia
    ? bgType === 'gif' && config.bgMediaSourceFrameCount
      ? Math.max(2, Math.min(MAX_BG_MEDIA_FRAMES, config.bgMediaSourceFrameCount))
      : Math.max(
          2,
          Math.min(
            MAX_BG_MEDIA_FRAMES,
            config.bgMediaSourceFrameCount
              ? Math.max(config.bgMediaSourceFrameCount, config.frameCount)
              : MAX_BG_MEDIA_FRAMES,
          ),
        )
    : MAX_PRESET_FRAMES;
  const canAdjustMediaFrameCount = isAnimatedBgMedia && Boolean(bgSourceFileRef.current) && bgFrameSliderMax > 2;
  const isBgSpeedMatched =
    isAnimatedBgMedia &&
    config.bgMediaAutoFrameDuration !== undefined &&
    Math.abs(config.frameDuration - config.bgMediaAutoFrameDuration) < 0.0015;
  const isBgCountMatched =
    isAnimatedBgMedia &&
    config.bgMediaAutoFrameCount !== undefined &&
    config.frameCount === config.bgMediaAutoFrameCount;
  const overlaySpeedVal = config.customAnimFrameDuration ?? 0.05;
  const overlaySpeedSliderMax = computeSpeedSliderMax(
    overlaySpeedVal,
    config.customAnimAutoFrameDuration,
  );
  const isOverlaySpeedModified =
    config.customAnimAutoFrameDuration !== undefined &&
    Math.abs(overlaySpeedVal - config.customAnimAutoFrameDuration) >= 0.0015;
  const selectedButtons =
    selectedWidget && selectedWidget.kind === 'button_group'
      ? getWidgetLocalizedButtons(activeScreenId, selectedWidget, lang)
      : [];

  const renderLoadingLogoEditor = () => {
    const mode: LoadingLogoMode = config.loadingLogoMode || 'default';
    return (
      <div className="media-section-box" style={{ gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600 }}>
            {tr(lang, 'โลโก้ Minecraft หน้าโหลดเข้าเกม', 'Loading Screen Minecraft Logo')}
          </span>
          <span className="tag tag-accent" style={{ fontSize: 10 }}>
            {mode.toUpperCase()}
          </span>
        </div>

        <div className="align-btn-group">
          {(
            [
              { id: 'default', th: 'ดั้งเดิม', en: 'Default' },
              { id: 'image', th: 'รูปเอง', en: 'Image' },
              { id: 'text', th: 'ข้อความ', en: 'Text' },
              { id: 'hidden', th: 'ซ่อน', en: 'Hide' },
            ] as Array<{ id: LoadingLogoMode; th: string; en: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`align-btn ${mode === opt.id ? 'active' : ''}`}
              onClick={() => patch({ loadingLogoMode: opt.id })}
            >
              {tr(lang, opt.th, opt.en)}
            </button>
          ))}
        </div>

        {mode === 'image' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {loadingLogoPreview && (
              <div
                style={{
                  height: 54,
                  borderRadius: 6,
                  background: 'rgba(10,14,22,0.75)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 4,
                }}
              >
                <img
                  src={loadingLogoPreview}
                  alt="Custom Loading Logo"
                  style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                />
              </div>
            )}
            <div style={{ display: 'flex', gap: 6 }}>
              <label className="btn btn-sm" style={{ flex: 1 }}>
                <ImagePlus size={13} strokeWidth={1.75} />
                <span>
                  {loadingLogoPreview
                    ? tr(lang, 'เปลี่ยนรูปโลโก้ (.png/.webp)', 'Replace Logo Image')
                    : tr(lang, 'อัปโหลดรูปโลโก้ (.png โปร่งใสแนะนำ)', 'Upload Logo Image (PNG)')}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    void handleUploadLoadingLogo(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {(loadingLogoPreview || config.hasCustomLoadingLogo) && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleResetLoadingLogo}
                  title={tr(lang, 'ลบรูปโลโก้', 'Clear logo image')}
                >
                  <Trash2 size={13} strokeWidth={1.75} />
                </button>
              )}
            </div>
          </div>
        )}

        {mode === 'text' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="field">
              <label className="field-label">{tr(lang, 'ข้อความโลโก้หน้าโหลด', 'Custom Logo Text')}</label>
              <input
                className="input"
                value={config.loadingLogoText ?? 'MINECRAFT'}
                onChange={(e) => patch({ loadingLogoText: e.target.value })}
                placeholder="MINECRAFT"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="field">
                <label className="field-label">{tr(lang, 'สีข้อความ', 'Text Color')}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="color"
                    value={config.loadingLogoColor || '#ffffff'}
                    onChange={(e) => patch({ loadingLogoColor: e.target.value })}
                    style={{
                      width: 34,
                      height: 28,
                      padding: 2,
                      borderRadius: 6,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-input)',
                      cursor: 'pointer',
                    }}
                  />
                  <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                    {config.loadingLogoColor || '#ffffff'}
                  </span>
                </div>
              </div>

              <div className="field">
                <label className="field-label">
                  <span>{tr(lang, 'ขนาด', 'Scale')}</span>
                  <span>{(config.loadingLogoFontScale ?? 2.2).toFixed(1)}x</span>
                </label>
                <input
                  type="range"
                  className="range-input"
                  min={1.0}
                  max={3.4}
                  step={0.1}
                  value={config.loadingLogoFontScale ?? 2.2}
                  onChange={(e) => patch({ loadingLogoFontScale: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>
        )}

        {mode !== 'hidden' && (
          <div className="field">
            <label className="field-label">{tr(lang, 'การจัดตำแหน่งโลโก้', 'Logo Alignment')}</label>
            <div className="align-btn-group">
              {(['left', 'center', 'right'] as GuiTextAlign[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`align-btn ${(config.loadingLogoAlign || 'center') === a ? 'active' : ''}`}
                  onClick={() => patch({ loadingLogoAlign: a })}
                >
                  {a === 'left' && <AlignLeft size={12} />}
                  {a === 'center' && <AlignCenter size={12} />}
                  {a === 'right' && <AlignRight size={12} />}
                  <span>
                    {a === 'left'
                      ? tr(lang, 'ซ้าย', 'Left')
                      : a === 'center'
                        ? tr(lang, 'กลาง', 'Center')
                        : tr(lang, 'ขวา', 'Right')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">{tr(lang, 'สร้าง GUI', 'GUI Creator')}</h1>
          <p className="page-sub">
            {tr(
              lang,
              `แก้ไขได้ครบ ${GUI_SCREEN_CATALOG.length} หน้าจอ ลากด้วยเมาส์ ใส่วิดีโอ/GIF อนิเมชัน Green Screen และตั้งหน้าปลายทางของปุ่ม`,
              `Edit all ${GUI_SCREEN_CATALOG.length} screens by mouse, add Video/GIF backgrounds, Green Screen animations, and in-game button targets.`,
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            disabled={actionsDisabled}
            onClick={() => void handleSave()}
          >
            <Save size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'บันทึก', 'Save')}</span>
          </button>
          <button
            type="button"
            className="btn"
            disabled={actionsDisabled}
            onClick={() => void handleExport('folder')}
          >
            <FolderOutput size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'ส่งออกโฟลเดอร์', 'Export Folder')}</span>
          </button>
          <button
            type="button"
            className="btn"
            disabled={actionsDisabled}
            onClick={() => void handleExport('install_minecraft')}
          >
            <PackageCheck size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'ติดตั้งลงเกม', 'Install to Game')}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={actionsDisabled}
            onClick={() => void handleExport('mcpack')}
          >
            <Download size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'ส่งออก .mcpack', 'Export .mcpack')}</span>
          </button>
        </div>
      </div>

      <div className="gui-split">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="segmented-tabs">
            <button
              type="button"
              className={`segmented-tab ${inspectorTab === 'layout' ? 'active' : ''}`}
              onClick={() => setInspectorTab('layout')}
            >
              <Move size={14} strokeWidth={1.75} />
              <span>{tr(lang, 'จัดวาง & ปุ่ม', 'Layout & Buttons')}</span>
            </button>
            <button
              type="button"
              className={`segmented-tab ${inspectorTab === 'theme' ? 'active' : ''}`}
              onClick={() => setInspectorTab('theme')}
            >
              <SlidersHorizontal size={14} strokeWidth={1.75} />
              <span>{tr(lang, 'ธีม วิดีโอ & Green Screen', 'Theme, Video & FX')}</span>
            </button>
          </div>

          {inspectorTab === 'layout' ? (
            <>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-surface-2)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {pickText(lang, currentScreenMeta.label)}
                  </span>
                  <span className="tag tag-neutral" style={{ fontFamily: 'var(--font-mono)' }}>
                    {currentScreenMeta.bedrockFile}
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {pickText(lang, currentScreenMeta.description)}
                </div>
                <div className="toggle-row" style={{ padding: '4px 0 0', borderBottom: 'none' }}>
                  <span>{tr(lang, 'รวมหน้านี้ในแพ็กตอนส่งออก', 'Include this screen in export')}</span>
                  <input
                    type="checkbox"
                    checked={currentScreen.enabled}
                    onChange={(e) => updateCurrentScreen({ enabled: e.target.checked }, true)}
                  />
                </div>
                <div className="toggle-row" style={{ padding: '4px 0 0', borderBottom: 'none' }}>
                  <span>{tr(lang, 'ใช้พื้นหลังอนิเมะ/วิดีโอในหน้านี้', 'Use anime/video background')}</span>
                  <input
                    type="checkbox"
                    checked={currentScreen.useAnimeBg}
                    onChange={(e) => updateCurrentScreen({ useAnimeBg: e.target.checked }, true)}
                  />
                </div>
                <div className="field" style={{ marginTop: 2 }}>
                  <label className="field-label">
                    <span>{tr(lang, 'ความมืดฉากหลังหน้านี้', 'Screen Dim Overlay')}</span>
                    <span>{Math.round(currentScreen.bgAlpha * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    className="range-input"
                    min={0}
                    max={0.9}
                    step={0.05}
                    value={currentScreen.bgAlpha}
                    onChange={(e) => updateCurrentScreen({ bgAlpha: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label">
                  <span>
                    {tr(
                      lang,
                      `ชิ้นส่วนในหน้านี้ (${currentWidgets.length})`,
                      `Widgets (${currentWidgets.length})`,
                    )}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {tr(lang, 'คลิกเพื่อเลือกหรือซ่อน', 'Click to select or hide')}
                  </span>
                </label>
                <div className="widget-layer-list">
                  {currentWidgets.map((w) => {
                    const isSel = selectedWidgetId === w.id;
                    const wLabel = getWidgetLocalizedLabel(activeScreenId, w, lang);
                    return (
                      <div
                        key={w.id}
                        className={`widget-layer-row ${isSel ? 'active' : ''}`}
                        onClick={() => setSelectedWidgetId(w.id)}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{wLabel}</div>
                          <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                            X {w.x}% · Y {w.y}% · {w.w}×{w.h}%
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-btn-plain"
                          title={
                            w.visible
                              ? tr(lang, 'ซ่อนชิ้นส่วนนี้', 'Hide widget')
                              : tr(lang, 'แสดงชิ้นส่วนนี้', 'Show widget')
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            updateWidget(w.id, { visible: !w.visible }, true);
                          }}
                        >
                          {w.visible ? (
                            <Eye size={14} strokeWidth={1.75} />
                          ) : (
                            <EyeOff size={14} strokeWidth={1.75} color="var(--text-muted)" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {selectedWidget ? (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>
                      {getWidgetLocalizedLabel(activeScreenId, selectedWidget, lang)}
                    </span>
                    <button type="button" className="btn btn-sm" onClick={handleResetWidget}>
                      <RotateCcw size={12} strokeWidth={1.75} />
                      <span>{tr(lang, 'รีเซ็ตชิ้นนี้', 'Reset Widget')}</span>
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div className="field">
                      <label className="field-label">X (%)</label>
                      <FreeNumberInput
                        value={selectedWidget.x}
                        min={0}
                        max={Math.max(0, 100 - selectedWidget.w)}
                        step={0.5}
                        onCommit={(val) => updateWidget(selectedWidget.id, { x: val })}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">Y (%)</label>
                      <FreeNumberInput
                        value={selectedWidget.y}
                        min={0}
                        max={Math.max(0, 100 - selectedWidget.h)}
                        step={0.5}
                        onCommit={(val) => updateWidget(selectedWidget.id, { y: val })}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">{tr(lang, 'กว้าง W (%)', 'Width W (%)')}</label>
                      <FreeNumberInput
                        value={selectedWidget.w}
                        min={8}
                        max={Math.max(8, 100 - selectedWidget.x)}
                        step={0.5}
                        onCommit={(val) => updateWidget(selectedWidget.id, { w: val })}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">{tr(lang, 'สูง H (%)', 'Height H (%)')}</label>
                      <FreeNumberInput
                        value={selectedWidget.h}
                        min={6}
                        max={Math.max(6, 100 - selectedWidget.y)}
                        step={0.5}
                        onCommit={(val) => updateWidget(selectedWidget.id, { h: val })}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label className="field-label">
                      <span>{tr(lang, 'ความทึบ', 'Opacity')}</span>
                      <span>{Math.round(selectedWidget.opacity * 100)}%</span>
                    </label>
                    <input
                      type="range"
                      className="range-input"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={selectedWidget.opacity}
                      onChange={(e) =>
                        updateWidget(selectedWidget.id, { opacity: Number(e.target.value) })
                      }
                    />
                  </div>

                  {selectedWidget.kind === 'button_group' ? (
                    <div className="field">
                      <label className="field-label">{tr(lang, 'สไตล์ปุ่มในเกม', 'In-Game Button Style')}</label>
                      <select
                        className="select"
                        style={{ height: 32, fontSize: 12, marginBottom: 8 }}
                        value={config.buttonStyle || 'glass'}
                        onChange={(e) => patch({ buttonStyle: e.target.value as GuiButtonStyle })}
                      >
                        {BUTTON_STYLES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {tr(lang, st.labelTh, st.labelEn)}
                          </option>
                        ))}
                      </select>

                      <div className="field-label">
                        <span>{tr(lang, 'ข้อความปุ่ม & หน้าปลายทางในเกม', 'Button Labels & Target Screens')}</span>
                        {selectedButtons.length < 6 && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ height: 24, padding: '0 8px' }}
                            onClick={() => {
                              const next: GuiButtonItem[] = [
                                ...selectedButtons,
                                {
                                  id: `btn_${Date.now()}`,
                                  label: tr(lang, `ปุ่มใหม่ ${selectedButtons.length + 1}`, `Button ${selectedButtons.length + 1}`),
                                  action: 'play_screen',
                                },
                              ];
                              updateWidgetButtons(selectedWidget.id, next, true);
                            }}
                          >
                            <Plus size={12} strokeWidth={1.75} />
                            <span>{tr(lang, 'เพิ่มปุ่ม', 'Add')}</span>
                          </button>
                        )}
                      </div>

                      <div className="button-editor-list">
                        {selectedButtons.map((btn, idx) => (
                          <div key={btn.id || idx} className="button-editor-row">
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                              <input
                                className="input"
                                style={{ height: 32, flex: 1 }}
                                value={btn.label}
                                placeholder={tr(lang, 'ข้อความบนปุ่ม', 'Button text')}
                                onChange={(e) => {
                                  const next = selectedButtons.map((b, i) =>
                                    i === idx ? { ...b, label: e.target.value } : b,
                                  );
                                  updateWidgetButtons(selectedWidget.id, next);
                                }}
                              />
                              {selectedButtons.length > 1 && (
                                <button
                                  type="button"
                                  className="icon-btn-plain danger"
                                  title={tr(lang, 'ลบปุ่มนี้', 'Remove button')}
                                  onClick={() => {
                                    const next = selectedButtons.filter((_, i) => i !== idx);
                                    updateWidgetButtons(selectedWidget.id, next, true);
                                  }}
                                >
                                  <Trash2 size={13} strokeWidth={1.75} />
                                </button>
                              )}
                            </div>
                            <select
                              className="select"
                              style={{ height: 30, fontSize: 12 }}
                              value={btn.action}
                              onChange={(e) => {
                                const action = e.target.value as GuiButtonActionId;
                                const next = selectedButtons.map((b, i) =>
                                  i === idx ? { ...b, action } : b,
                                );
                                updateWidgetButtons(selectedWidget.id, next, true);
                              }}
                            >
                              {GUI_BUTTON_ACTIONS.map((act) => (
                                <option key={act.id} value={act.id}>
                                  {tr(lang, 'ไปที่: ', 'Go to: ')}
                                  {pickText(lang, act.label)}
                                  {act.bedrockButtonName ? ` (${act.bedrockButtonName})` : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : selectedWidget.kind === 'logo' ? (
                    renderLoadingLogoEditor()
                  ) : (
                    <>
                      {selectedWidget.text !== undefined && selectedWidget.kind !== 'settings_list' && (
                        <div className="field">
                          <label className="field-label">
                            <span>
                              {selectedWidget.kind === 'avatar'
                                ? tr(lang, 'ชื่อผู้เล่นตัวอย่าง / ชื่อที่กำหนดเอง', 'Player Name Text')
                                : selectedWidget.kind === 'grid'
                                  ? tr(lang, 'ข้อความหัวกล่อง (พิมพ์ได้อิสระ)', 'Grid Header Text (Free Input)')
                                  : tr(lang, 'ข้อความแสดงผล', 'Display Text')}
                            </span>
                            {getWidgetLocalizedText(activeScreenId, selectedWidget, lang) !== '' && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ height: 20, padding: '0 6px', fontSize: 10.5 }}
                                onClick={() => updateWidget(selectedWidget.id, { text: '' }, true)}
                              >
                                {tr(lang, 'ล้าง', 'Clear')}
                              </button>
                            )}
                          </label>
                          <input
                            className="input"
                            value={getWidgetLocalizedText(activeScreenId, selectedWidget, lang)}
                            placeholder={tr(lang, 'พิมพ์ข้อความอิสระ หรือเว้นว่างเพื่อซ่อน', 'Type freely or leave blank')}
                            onChange={(e) =>
                              updateWidget(selectedWidget.id, { text: e.target.value })
                            }
                          />
                        </div>
                      )}

                      {selectedWidget.kind === 'avatar' && (
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 600 }}>
                            {tr(lang, 'ตั้งค่าตัวละคร & โปรไฟล์ (Character & Profile)', 'Character & Profile Settings')}
                          </div>

                          <div className="toggle-row" style={{ padding: '2px 0' }}>
                            <span>{tr(lang, 'แสดงกรอบการ์ด', 'Show Card Frame / Border')}</span>
                            <input
                              type="checkbox"
                              checked={selectedWidget.avatarShowFrame !== false}
                              onChange={(e) =>
                                updateWidget(selectedWidget.id, { avatarShowFrame: e.target.checked }, true)
                              }
                            />
                          </div>

                          {selectedWidget.avatarShowFrame !== false && (
                            <div className="field">
                              <label className="field-label">{tr(lang, 'สไตล์กรอบ', 'Frame Style')}</label>
                              <div className="align-btn-group">
                                {(
                                  [
                                    { id: 'accent', th: 'ขอบสีธีม (Accent)', en: 'Accent Border' },
                                    { id: 'subtle', th: 'กรอบเรียบ (Subtle)', en: 'Subtle Glass' },
                                  ] as Array<{ id: AvatarFrameStyle; th: string; en: string }>
                                ).map((st) => (
                                  <button
                                    key={st.id}
                                    type="button"
                                    className={`align-btn ${(selectedWidget.avatarFrameStyle || 'accent') === st.id ? 'active' : ''}`}
                                    onClick={() =>
                                      updateWidget(selectedWidget.id, { avatarFrameStyle: st.id }, true)
                                    }
                                  >
                                    {tr(lang, st.th, st.en)}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="field">
                            <label className="field-label">
                              {tr(lang, 'ตำแหน่งชื่อผู้เล่น (Player Name)', 'Player Name Position')}
                            </label>
                            <div className="align-btn-group" style={{ flexWrap: 'wrap' }}>
                              {(
                                [
                                  { id: 'top', th: 'บน', en: 'Top' },
                                  { id: 'bottom', th: 'ล่าง', en: 'Bottom' },
                                  { id: 'left', th: 'ซ้าย', en: 'Left' },
                                  { id: 'right', th: 'ขวา', en: 'Right' },
                                  { id: 'hidden', th: 'ซ่อน', en: 'Hide' },
                                ] as Array<{ id: AvatarNamePosition; th: string; en: string }>
                              ).map((pos) => (
                                <button
                                  key={pos.id}
                                  type="button"
                                  className={`align-btn ${(selectedWidget.avatarNamePosition || 'bottom') === pos.id ? 'active' : ''}`}
                                  onClick={() =>
                                    updateWidget(selectedWidget.id, { avatarNamePosition: pos.id }, true)
                                  }
                                >
                                  {tr(lang, pos.th, pos.en)}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="toggle-row" style={{ padding: '2px 0' }}>
                            <span>
                              {tr(
                                lang,
                                'ใช้ชื่อผู้เล่นจริงในเกม (#playername)',
                                'Use Live In-Game Gamertag (#playername)',
                              )}
                            </span>
                            <input
                              type="checkbox"
                              checked={selectedWidget.avatarUseLiveName !== false}
                              onChange={(e) =>
                                updateWidget(
                                  selectedWidget.id,
                                  { avatarUseLiveName: e.target.checked },
                                  true,
                                )
                              }
                            />
                          </div>
                        </div>
                      )}

                      {selectedWidget.kind === 'grid' && (() => {
                        const defDims = getDefaultGridDims(activeScreenId, selectedWidget.id);
                        const curCols = selectedWidget.gridCols ?? defDims.cols;
                        const curRows = selectedWidget.gridRows ?? defDims.rows;
                        const isSeparate = Boolean(selectedWidget.gridCustomStyle);
                        const sharedSize = config.uniformGridSlotSize ?? (currentScreenMeta.uiProfile === 'pocket' ? 22 : 18);
                        const sharedGap = config.uniformGridSlotGap ?? (currentScreenMeta.uiProfile === 'pocket' ? 3 : 2);
                        const activeSize = isSeparate ? (selectedWidget.gridSlotSize ?? sharedSize) : sharedSize;
                        const activeGap = isSeparate ? (selectedWidget.gridSlotGap ?? sharedGap) : sharedGap;

                        return (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                              <span style={{ fontSize: 12, fontWeight: 600 }}>
                                {tr(lang, 'ตั้งค่าช่องตาราง (Grid Slots)', 'Grid Slots Settings')}
                              </span>
                              <span className="tag tag-accent" style={{ fontSize: 10 }}>
                                {curCols}×{curRows} ({curCols * curRows})
                              </span>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                              <div className="field">
                                <label className="field-label">{tr(lang, 'คอลัมน์ (Cols)', 'Columns')}</label>
                                <FreeNumberInput
                                  value={curCols}
                                  min={1}
                                  max={12}
                                  integer
                                  onCommit={(val) => updateWidget(selectedWidget.id, { gridCols: val })}
                                />
                              </div>
                              <div className="field">
                                <label className="field-label">{tr(lang, 'แถว (Rows)', 'Rows')}</label>
                                <FreeNumberInput
                                  value={curRows}
                                  min={1}
                                  max={8}
                                  integer
                                  onCommit={(val) => updateWidget(selectedWidget.id, { gridRows: val })}
                                />
                              </div>
                            </div>

                            <div className="toggle-row" style={{ padding: '2px 0' }}>
                              <span style={{ fontSize: 12 }}>
                                {isSeparate
                                  ? tr(lang, 'ปรับแยกเฉพาะกล่องนี้ (Separate)', 'Separate Size for This Grid')
                                  : tr(lang, 'ขนาดช่องเท่ากันทุกกล่อง (Uniform)', 'Equal Slot Size Across All Grids')}
                              </span>
                              <input
                                type="checkbox"
                                checked={isSeparate}
                                onChange={(e) => {
                                  const nextSep = e.target.checked;
                                  updateWidget(
                                    selectedWidget.id,
                                    {
                                      gridCustomStyle: nextSep,
                                      ...(nextSep
                                        ? {
                                            gridSlotSize: selectedWidget.gridSlotSize ?? sharedSize,
                                            gridSlotGap: selectedWidget.gridSlotGap ?? sharedGap,
                                          }
                                        : {}),
                                    },
                                    true,
                                  );
                                }}
                              />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                              <div className="field">
                                <label className="field-label">
                                  <span>
                                    {isSeparate
                                      ? tr(lang, 'ขนาดช่อง (แยก)', 'Slot Size (Custom)')
                                      : tr(lang, 'ขนาดช่อง (รวมทุกอัน)', 'Uniform Slot Size')}
                                  </span>
                                  <span>{activeSize}px</span>
                                </label>
                                <FreeNumberInput
                                  value={activeSize}
                                  min={10}
                                  max={34}
                                  integer
                                  onCommit={(val) => {
                                    if (isSeparate) {
                                      updateWidget(selectedWidget.id, { gridSlotSize: val });
                                    } else {
                                      patch({ uniformGridSlotSize: val });
                                    }
                                  }}
                                />
                              </div>

                              <div className="field">
                                <label className="field-label">
                                  <span>
                                    {isSeparate
                                      ? tr(lang, 'ระยะห่าง (แยก)', 'Gap (Custom)')
                                      : tr(lang, 'ระยะห่าง (รวมทุกอัน)', 'Uniform Gap')}
                                  </span>
                                  <span>{activeGap}px</span>
                                </label>
                                <FreeNumberInput
                                  value={activeGap}
                                  min={0}
                                  max={8}
                                  integer
                                  onCommit={(val) => {
                                    if (isSeparate) {
                                      updateWidget(selectedWidget.id, { gridSlotGap: val });
                                    } else {
                                      patch({ uniformGridSlotGap: val });
                                    }
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {selectedWidget.kind === 'title' && (
                        <div className="field">
                          <label className="field-label">
                            <span>{tr(lang, 'ข้อความรอง / เครดิต (แก้ไขหรือลบได้)', 'Subtitle / Credit (Editable)')}</span>
                            {getWidgetLocalizedSubtitle(activeScreenId, selectedWidget, lang) !== '' && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ height: 22, padding: '0 8px' }}
                                onClick={() => updateWidget(selectedWidget.id, { subtitle: '' }, true)}
                              >
                                {tr(lang, 'ลบข้อความรอง', 'Clear')}
                              </button>
                            )}
                          </label>
                          <input
                            className="input"
                            value={
                              activeScreenId === 'start_screen' &&
                              (selectedWidget.subtitle === undefined ||
                                selectedWidget.subtitle === 'v1.0.0 · PEADDED Creator')
                                ? `v${config.version.join('.')} · ${config.author || 'GrangGlamTud Studio'}`
                                : getWidgetLocalizedSubtitle(activeScreenId, selectedWidget, lang)
                            }
                            placeholder={tr(lang, 'เว้นว่างไว้เพื่อซ่อนข้อความรอง', 'Leave blank to hide subtitle')}
                            onChange={(e) =>
                              updateWidget(selectedWidget.id, { subtitle: e.target.value })
                            }
                          />
                        </div>
                      )}
                    </>
                  )}

                  {TEXT_ALIGNABLE_KINDS.has(selectedWidget.kind) && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div className="field">
                        <label className="field-label">
                          <span>{tr(lang, 'การจัดแนวข้อความ', 'Text Alignment')}</span>
                          {selectedWidget.textAlign && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 20, padding: '0 6px', fontSize: 10.5 }}
                              onClick={() => updateWidget(selectedWidget.id, { textAlign: undefined }, true)}
                            >
                              {tr(lang, 'ตามธีม', 'Theme')}
                            </button>
                          )}
                        </label>
                        <div className="align-btn-group">
                          {(['left', 'center', 'right'] as GuiTextAlign[]).map((a) => {
                            const cur = selectedWidget.textAlign || config.defaultTextAlign || 'left';
                            return (
                              <button
                                key={a}
                                type="button"
                                className={`align-btn ${cur === a ? 'active' : ''}`}
                                onClick={() => updateWidget(selectedWidget.id, { textAlign: a }, true)}
                              >
                                {a === 'left' && <AlignLeft size={12} />}
                                {a === 'center' && <AlignCenter size={12} />}
                                {a === 'right' && <AlignRight size={12} />}
                                <span>
                                  {a === 'left'
                                    ? tr(lang, 'ซ้าย', 'Left')
                                    : a === 'center'
                                      ? tr(lang, 'กลาง', 'Center')
                                      : tr(lang, 'ขวา', 'Right')}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="field">
                        <label className="field-label">{tr(lang, 'ทิศทางการเรียงข้อความ', 'Text Direction')}</label>
                        <div className="align-btn-group">
                          {(
                            [
                              { id: 'ltr', th: 'ซ้าย → ขวา (LTR)', en: 'Left → Right (LTR)' },
                              { id: 'rtl', th: 'ขวา → ซ้าย (RTL)', en: 'Right → Left (RTL)' },
                            ] as Array<{ id: GuiTextDirection; th: string; en: string }>
                          ).map((d) => {
                            const cur = selectedWidget.textDirection || config.defaultTextDirection || 'ltr';
                            return (
                              <button
                                key={d.id}
                                type="button"
                                className={`align-btn ${cur === d.id ? 'active' : ''}`}
                                onClick={() => updateWidget(selectedWidget.id, { textDirection: d.id }, true)}
                              >
                                {tr(lang, d.th, d.en)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="field">
                        <label className="field-label">{tr(lang, 'ฟอนต์เฉพาะชิ้นนี้', 'Widget Font')}</label>
                        <select
                          className="select"
                          style={{ height: 30, fontSize: 12 }}
                          value={selectedWidget.fontType || ''}
                          onChange={(e) =>
                            updateWidget(
                              selectedWidget.id,
                              { fontType: e.target.value || undefined },
                              true,
                            )
                          }
                        >
                          <option value="">
                            {tr(lang, 'ใช้ฟอนต์หลักของแพ็ก', 'Use Pack Default Font')}
                          </option>
                          {BEDROCK_FONTS.map((f) => (
                            <option key={f.id} value={f.id}>
                              {tr(lang, f.labelTh, f.labelEn)}
                            </option>
                          ))}
                          {customFonts.map((cf) => (
                            <option key={cf.id} value={cf.fontName}>
                              ★ {cf.name} ({cf.fileName})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="field">
                    <label className="field-label">
                      <span>{tr(lang, 'สีเฉพาะชิ้นนี้', 'Widget Color')}</span>
                      {selectedWidget.color && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ height: 22, padding: '0 8px' }}
                          onClick={() => updateWidget(selectedWidget.id, { color: undefined }, true)}
                        >
                          {tr(lang, 'ใช้สีหลัก', 'Use Accent')}
                        </button>
                      )}
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        type="color"
                        value={selectedWidget.color || config.accentHex}
                        onChange={(e) => updateWidget(selectedWidget.id, { color: e.target.value })}
                        style={{
                          width: 36,
                          height: 30,
                          padding: 2,
                          borderRadius: 6,
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-input)',
                          cursor: 'pointer',
                        }}
                      />
                      <span style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                        {selectedWidget.color || `${config.accentHex} (${tr(lang, 'สีหลัก', 'Accent')})`}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: 8 }}>
                  {tr(
                    lang,
                    'คลิกชิ้นส่วนบนตัวอย่างด้านขวาแล้วลากด้วยเมาส์เพื่อปรับตำแหน่งหรือขนาด',
                    'Click any element on the right preview and drag to move or resize.',
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Project Cover Image (pack_icon.png) */}
              <div className="project-icon-picker">
                <div className="pack-thumb pack-thumb-lg">
                  {packIconPreview ? (
                    <img src={packIconPreview} alt={config.packName} />
                  ) : (
                    <div
                      className="pack-thumb-fallback"
                      style={{ borderColor: config.accentHex, color: config.accentHex }}
                    >
                      UI
                    </div>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                    {tr(lang, 'รูปโปรเจกต์ (pack_icon.png)', 'Project Image (pack_icon.png)')}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <label className="btn btn-sm">
                      <ImagePlus size={13} strokeWidth={1.75} />
                      <span>{tr(lang, 'เลือกรูปเอง', 'Upload Image')}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          void handleUploadPackIcon(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {config.hasCustomPackIcon && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={handleResetPackIcon}
                        title={tr(lang, 'ใช้รูปค่าเริ่มต้น', 'Reset to default icon')}
                      >
                        <RotateCcw size={12} strokeWidth={1.75} />
                        <span>{tr(lang, 'รีเซ็ต', 'Reset')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="field">
                <label className="field-label">{tr(lang, 'ชื่อแพ็ก GUI', 'Pack Name')}</label>
                <input
                  className="input"
                  value={config.packName}
                  onChange={(e) => patch({ packName: e.target.value })}
                  placeholder="My GrangGlamTud Anime UI"
                />
              </div>

              <div className="field">
                <label className="field-label">{tr(lang, 'คำอธิบาย', 'Description')}</label>
                <input
                  className="input"
                  value={config.description}
                  onChange={(e) => patch({ description: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 96px', gap: 8 }}>
                <div className="field">
                  <label className="field-label">
                    {tr(lang, 'ชื่อผู้สร้าง / เครดิต', 'Author / Credit')}
                  </label>
                  <input
                    className="input"
                    value={config.author}
                    placeholder={tr(lang, 'เว้นว่างได้', 'Optional')}
                    onChange={(e) => patch({ author: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label className="field-label">{tr(lang, 'เวอร์ชัน', 'Version')}</label>
                  <input
                    className="input"
                    value={versionInput}
                    placeholder="1.0.0"
                    onChange={(e) => {
                      const val = e.target.value;
                      setVersionInput(val);
                      patch({ version: parseVersionString(val, config.version) });
                    }}
                  />
                </div>
              </div>

              {renderLoadingLogoEditor()}

              {/* Background Media: Video / GIF / Image */}
              <div className="media-section-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                    {tr(lang, 'พื้นหลัง: วิดีโอ / GIF / รูปภาพ', 'Background: Video / GIF / Image')}
                  </span>
                  {bgType !== 'preset' && (
                    <span className="tag tag-accent">
                      {bgType.toUpperCase()}
                      {bgFrameUrls.length > 1 ? ` · ${bgFrameUrls.length}f` : ''}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {config.bgMediaName ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {config.bgMediaName}
                      </span>
                      {isAnimatedBgMedia && (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                          {config.bgMediaSourceFrameCount &&
                          config.bgMediaSourceFrameCount > (bgFrameUrls.length || config.frameCount)
                            ? tr(
                                lang,
                                `ดึง ${bgFrameUrls.length || config.frameCount}/${config.bgMediaSourceFrameCount} เฟรม${config.bgMediaDurationSec ? ` · ${config.bgMediaDurationSec}s` : ''}${config.bgMediaSourceFps ? ` · ต้นฉบับ ${config.bgMediaSourceFps} FPS` : ''}`,
                                `Sampled ${bgFrameUrls.length || config.frameCount}/${config.bgMediaSourceFrameCount}f${config.bgMediaDurationSec ? ` · ${config.bgMediaDurationSec}s` : ''}${config.bgMediaSourceFps ? ` · Src ${config.bgMediaSourceFps} FPS` : ''}`,
                              )
                            : tr(
                                lang,
                                `${bgFrameUrls.length || config.frameCount} เฟรม${config.bgMediaDurationSec ? ` · ${config.bgMediaDurationSec}s` : ''}${config.bgMediaSourceFps ? ` · ${config.bgMediaSourceFps} FPS` : ''} (ซิงก์อัตโนมัติ)`,
                                `${bgFrameUrls.length || config.frameCount} frames${config.bgMediaDurationSec ? ` · ${config.bgMediaDurationSec}s` : ''}${config.bgMediaSourceFps ? ` · ${config.bgMediaSourceFps} FPS` : ''} (Auto-matched)`,
                              )}
                        </span>
                      )}
                    </div>
                  ) : (
                    tr(
                      lang,
                      'รองรับ .mp4, .webm, .mov, .gif, .png, .jpg (ปรับความเร็วและจำนวนเฟรมตามไฟล์อัตโนมัติ)',
                      'Supports .mp4, .webm, .mov, .gif, .png, .jpg (auto-matches frame speed & count).',
                    )
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <label className="btn btn-sm" style={{ flex: 1 }}>
                    {processingBg ? (
                      <Loader2 size={13} strokeWidth={1.75} className="spin" />
                    ) : (
                      <Film size={13} strokeWidth={1.75} />
                    )}
                    <span>
                      {processingBg
                        ? tr(lang, 'กำลังดึงเฟรม...', 'Extracting frames...')
                        : bgType !== 'preset'
                          ? tr(lang, 'เปลี่ยนวิดีโอ / GIF / รูป', 'Replace Video / GIF / Image')
                          : tr(lang, 'เพิ่มวิดีโอ / GIF / รูป', 'Add Video / GIF / Image')}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,image/gif,image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      disabled={processingBg}
                      onChange={(e) => {
                        void handleUploadBgMedia(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {bgType !== 'preset' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={handleClearBgMedia}
                      title={tr(lang, 'ลบสื่อพื้นหลัง', 'Clear custom background')}
                    >
                      <Trash2 size={13} strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                {(bgType === 'video' || bgType === 'gif') && (
                  <div className="field" style={{ marginTop: 4 }}>
                    <label className="field-label">
                      <span>{tr(lang, 'โหมดวนลูปวิดีโอ (กันกระตุกตอนจบ)', 'Video Loop Mode (Anti-Stutter)')}</span>
                    </label>
                    <div className="align-btn-group">
                      {(
                        [
                          { id: 'crossfade', th: 'ลูปเนียน (Crossfade)', en: 'Smooth Loop' },
                          { id: 'pingpong', th: 'ไป-กลับ (Ping-Pong)', en: 'Ping-Pong' },
                          { id: 'normal', th: 'วนปกติ', en: 'Direct' },
                        ] as Array<{ id: BgLoopMode; th: string; en: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={processingBg}
                          className={`align-btn ${(config.bgLoopMode || 'crossfade') === m.id ? 'active' : ''}`}
                          onClick={() => handleBgLoopModeChange(m.id)}
                        >
                          {tr(lang, m.th, m.en)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Custom Animation (Strict Green Screen Required) */}
              <div className="media-section-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                    {tr(lang, 'อนิเมชันใส่เอง (ต้องเป็น Green Screen)', 'Custom Animation (Green Screen Only)')}
                  </span>
                  {config.customAnimEnabled && animOverlayUrls.length > 0 && (
                    <span className="tag tag-success">
                      <CheckCircle2 size={11} strokeWidth={2} />
                      <span>{animOverlayUrls.length}f</span>
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {config.customAnimName
                    ? `${config.customAnimName}${greenScreenPercent !== null ? ` (Green ${greenScreenPercent}%)` : ''}`
                    : tr(
                        lang,
                        'อัปโหลดวิดีโอหรือ GIF พื้นหลังสีเขียว (#00FF00) เพื่อตัดพื้นโปร่งใสซ้อนบน GUI',
                        'Upload a green-screen (#00FF00) Video or GIF to chroma-key transparently over your GUI.',
                      )}
                </div>

                {greenScreenError && (
                  <div className="ai-diag-box err" style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                    <AlertCircle size={14} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{greenScreenError}</span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6 }}>
                  <label className="btn btn-sm" style={{ flex: 1 }}>
                    {processingAnim ? (
                      <Loader2 size={13} strokeWidth={1.75} className="spin" />
                    ) : (
                      <Sparkles size={13} strokeWidth={1.75} />
                    )}
                    <span>
                      {processingAnim
                        ? tr(lang, 'กำลังตรวจ Green Screen...', 'Checking Green Screen...')
                        : animOverlayUrls.length > 0
                          ? tr(lang, 'เปลี่ยนไฟล์ Green Screen', 'Replace Green Screen File')
                          : tr(lang, 'ใส่ไฟล์ Green Screen', 'Upload Green Screen')}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,image/gif,image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      disabled={processingAnim}
                      onChange={(e) => {
                        void handleUploadGreenScreenAnim(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {animOverlayUrls.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={handleClearGreenScreenAnim}
                      title={tr(lang, 'ลบอนิเมชัน Green Screen', 'Remove Green Screen animation')}
                    >
                      <Trash2 size={13} strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                {animOverlayUrls.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                    <div className="toggle-row" style={{ padding: '2px 0' }}>
                      <span>{tr(lang, 'เปิดแสดงอนิเมชัน Green Screen', 'Show Green Screen overlay')}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(config.customAnimEnabled)}
                        onChange={(e) => {
                          patch({ customAnimEnabled: e.target.checked });
                          setAnimOverlayDirty(true);
                        }}
                      />
                    </div>

                    {rawGreenFramesRef.current.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <div className="field">
                          <label className="field-label">
                            <span>{tr(lang, 'ความไวตัดเขียว', 'Key Threshold')}</span>
                            <span>{Math.round((config.chromaKeyThreshold ?? 0.44) * 100)}%</span>
                          </label>
                          <input
                            type="range"
                            className="range-input"
                            min={0.18}
                            max={0.82}
                            step={0.02}
                            value={config.chromaKeyThreshold ?? 0.44}
                            onChange={(e) =>
                              handleAdjustChromaKey(
                                Number(e.target.value),
                                config.chromaKeySmoothness ?? 0.12,
                              )
                            }
                          />
                        </div>
                        <div className="field">
                          <label className="field-label">
                            <span>{tr(lang, 'ความเนียนขอบ', 'Edge Feather')}</span>
                            <span>{Math.round((config.chromaKeySmoothness ?? 0.12) * 100)}%</span>
                          </label>
                          <input
                            type="range"
                            className="range-input"
                            min={0.02}
                            max={0.32}
                            step={0.02}
                            value={config.chromaKeySmoothness ?? 0.12}
                            onChange={(e) =>
                              handleAdjustChromaKey(
                                config.chromaKeyThreshold ?? 0.44,
                                Number(e.target.value),
                              )
                            }
                          />
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div className="field">
                        <label className="field-label">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <span>{tr(lang, 'ความเร็วอนิเมชัน', 'Overlay Speed')}</span>
                            {isOverlaySpeedModified && config.customAnimAutoFrameDuration && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ height: 18, padding: '0 6px', fontSize: 10 }}
                                onClick={() =>
                                  patch({ customAnimFrameDuration: config.customAnimAutoFrameDuration })
                                }
                              >
                                {tr(lang, 'ตามไฟล์', 'Sync')}
                              </button>
                            )}
                          </span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                            {formatFrameSpeed(overlaySpeedVal)}
                          </span>
                        </label>
                        <input
                          type="range"
                          className="range-input"
                          min={MIN_FRAME_DURATION_SEC}
                          max={overlaySpeedSliderMax}
                          step={0.001}
                          value={overlaySpeedVal}
                          onChange={(e) => patch({ customAnimFrameDuration: Number(e.target.value) })}
                        />
                      </div>
                      <div className="field">
                        <label className="field-label">{tr(lang, 'ขนาดการวาง', 'Overlay Fit')}</label>
                        <select
                          className="select"
                          style={{ height: 30, fontSize: 12 }}
                          value={config.customAnimFit || 'contain'}
                          onChange={(e) => patch({ customAnimFit: e.target.value as OverlayFitMode })}
                        >
                          <option value="contain">{tr(lang, 'พอดีจอ (Contain)', 'Fit Inside (Contain)')}</option>
                          <option value="cover">{tr(lang, 'เต็มจอ (Cover)', 'Fill Screen (Cover)')}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="field">
                <label className="field-label">
                  {tr(lang, 'ชุดอนิเมชันสำเร็จรูป (GrangGlamTud Studio)', 'Built-in Anime Presets (GrangGlamTud Studio)')}
                </label>
                <div className="preset-grid">
                  {ANIME_PRESET_META.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`preset-btn ${config.animePreset === p.id && bgType === 'preset' ? 'active' : ''}`}
                      onClick={() => {
                        if (bgReextractTimerRef.current !== null) {
                          window.clearTimeout(bgReextractTimerRef.current);
                          bgReextractTimerRef.current = null;
                        }
                        if (bgType !== 'preset') {
                          bgExtractSeqRef.current += 1;
                          bgSourceFileRef.current = null;
                          setProcessingBg(false);
                          setBgStaticUrl(undefined);
                          setBgFrameUrls([]);
                          setBgMediaDirty(true);
                        }
                        const wasAnimatedMedia = bgType === 'video' || bgType === 'gif';
                        patch({
                          animePreset: p.id,
                          bgMediaType: 'preset',
                          bgMediaName: undefined,
                          bgMediaFrameCount: undefined,
                          bgMediaSourceFrameCount: undefined,
                          bgMediaDurationSec: undefined,
                          bgMediaSourceFps: undefined,
                          bgMediaAutoFrameDuration: undefined,
                          bgMediaAutoFrameCount: undefined,
                          useBackgroundAnimation: p.id !== 'static_custom',
                          ...(wasAnimatedMedia
                            ? {
                                frameCount: DEFAULT_CONFIG.frameCount,
                                frameDuration: DEFAULT_CONFIG.frameDuration,
                              }
                            : {}),
                        });
                      }}
                    >
                      <span>{pickText(lang, p.label)}</span>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: p.dot,
                          flexShrink: 0,
                        }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label className="field-label">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>{tr(lang, 'ความเร็วเฟรมพื้นหลัง', 'Background Frame Speed')}</span>
                    {isAnimatedBgMedia && isBgSpeedMatched && (
                      <span className="tag tag-accent" style={{ fontSize: 10, padding: '1px 6px' }}>
                        {tr(lang, `ตาม ${bgType.toUpperCase()}`, `Auto ${bgType.toUpperCase()}`)}
                      </span>
                    )}
                    {isAnimatedBgMedia && !isBgSpeedMatched && config.bgMediaAutoFrameDuration && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 20, padding: '0 7px', fontSize: 10.5 }}
                        onClick={handleResetBgSpeedToFile}
                      >
                        <RotateCcw size={10} strokeWidth={2} />
                        <span>{tr(lang, 'ตามไฟล์เดิม', 'Sync to File')}</span>
                      </button>
                    )}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                    {isStaticBgImage
                      ? tr(lang, 'ภาพนิ่ง', 'Static')
                      : formatFrameSpeed(config.frameDuration)}
                  </span>
                </label>
                <input
                  type="range"
                  className="range-input"
                  min={isAnimatedBgMedia ? MIN_FRAME_DURATION_SEC : 0.02}
                  max={bgSpeedSliderMax}
                  step={isAnimatedBgMedia ? 0.001 : 0.01}
                  disabled={isStaticBgImage || processingBg}
                  value={Math.min(
                    bgSpeedSliderMax,
                    Math.max(isAnimatedBgMedia ? MIN_FRAME_DURATION_SEC : 0.02, config.frameDuration),
                  )}
                  onChange={(e) => patch({ frameDuration: Number(e.target.value) })}
                />
              </div>

              <div className="field">
                <label className="field-label">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>{tr(lang, 'จำนวนเฟรมที่ดึง / สร้าง', 'Pack Frame Count')}</span>
                    {isAnimatedBgMedia && isBgCountMatched && (
                      <span className="tag tag-accent" style={{ fontSize: 10, padding: '1px 6px' }}>
                        {tr(lang, `ตาม ${bgType.toUpperCase()}`, `Auto ${bgType.toUpperCase()}`)}
                      </span>
                    )}
                    {isAnimatedBgMedia &&
                      !isBgCountMatched &&
                      bgSourceFileRef.current &&
                      config.bgMediaAutoFrameCount && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ height: 20, padding: '0 7px', fontSize: 10.5 }}
                          disabled={processingBg}
                          onClick={handleResetBgCountToFile}
                        >
                          <RotateCcw size={10} strokeWidth={2} />
                          <span>{tr(lang, 'ตามไฟล์เดิม', 'Sync to File')}</span>
                        </button>
                      )}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                    {processingBg
                      ? tr(lang, 'กำลังปรับ...', 'Updating...')
                      : isStaticBgImage
                        ? tr(lang, '1 เฟรม (ภาพนิ่ง)', '1 frame (static)')
                        : tr(lang, `${config.frameCount} เฟรม`, `${config.frameCount} frames`)}
                  </span>
                </label>
                <input
                  type="range"
                  className="range-input"
                  min={isAnimatedBgMedia ? 2 : 6}
                  max={bgFrameSliderMax}
                  step={isAnimatedBgMedia ? 1 : 2}
                  disabled={
                    isStaticBgImage ||
                    processingBg ||
                    (isAnimatedBgMedia && !canAdjustMediaFrameCount)
                  }
                  value={
                    isStaticBgImage
                      ? 6
                      : Math.min(bgFrameSliderMax, Math.max(isAnimatedBgMedia ? 2 : 6, config.frameCount))
                  }
                  onChange={(e) => handlePackFrameCountChange(Number(e.target.value))}
                />
                {isAnimatedBgMedia && !bgSourceFileRef.current && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {tr(
                      lang,
                      'ใช้จำนวนเฟรมตามไฟล์ที่บันทึกไว้ (อัปโหลดวิดีโอ/GIF ใหม่หากต้องการปรับจำนวนเฟรม)',
                      'Matched to saved media frames (re-upload Video/GIF to change frame count).',
                    )}
                  </div>
                )}
              </div>

              <div className="field">
                <label className="field-label">
                  <span>{tr(lang, 'สีหลักของไอคอนและ Gradient', 'Accent & Gradient Color')}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                    {config.accentHex}
                  </span>
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="color"
                    value={config.accentHex}
                    onChange={(e) => patch({ accentHex: e.target.value })}
                    style={{
                      width: 38,
                      height: 32,
                      padding: 2,
                      borderRadius: 6,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-input)',
                      cursor: 'pointer',
                    }}
                  />
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patch({ accentHex: hex })}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: hex,
                        border:
                          config.accentHex === hex
                            ? '2px solid var(--text-primary)'
                            : '1px solid var(--border-strong)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label className="field-label">
                    <span>{tr(lang, 'ความทึบ Gradient', 'Gradient Opacity')}</span>
                    <span>{Math.round(config.gradientAlpha * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    className="range-input"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.gradientAlpha}
                    onChange={(e) => patch({ gradientAlpha: Number(e.target.value) })}
                  />
                </div>

                <div className="field">
                  <label className="field-label">
                    <span>{tr(lang, 'ความมืดฉากหลัง', 'Backdrop Dim')}</span>
                    <span>{Math.round(config.blackOverlayAlpha * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    className="range-input"
                    min={0}
                    max={0.95}
                    step={0.05}
                    value={config.blackOverlayAlpha}
                    onChange={(e) => patch({ blackOverlayAlpha: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label">{tr(lang, 'สไตล์ปุ่มในเกม (9-Slice)', 'In-Game Button Style (9-Slice)')}</label>
                <select
                  className="select"
                  value={config.buttonStyle || 'glass'}
                  onChange={(e) => patch({ buttonStyle: e.target.value as GuiButtonStyle })}
                >
                  {BUTTON_STYLES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {tr(lang, st.labelTh, st.labelEn)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fonts & Real Text Alignment */}
              <div className="media-section-box" style={{ gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Type size={13} strokeWidth={1.8} />
                    <span>{tr(lang, 'ฟอนต์ & การจัดแนวข้อความ', 'Fonts & Text Alignment')}</span>
                  </span>
                  {customFonts.length > 0 && (
                    <span className="tag tag-accent" style={{ fontSize: 10 }}>
                      +{customFonts.length} {tr(lang, 'ฟอนต์เอง', 'custom')}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label className="field-label">{tr(lang, 'ฟอนต์หลักของแพ็ก', 'Active Pack Font')}</label>
                  <select
                    className="select"
                    value={normalizeUiFontChoice(config.fontType, customFonts)}
                    onChange={(e) => patch({ fontType: e.target.value as NomeDesuFontType })}
                  >
                    <optgroup label={tr(lang, 'ฟอนต์มาตรฐานในเกม', 'Built-in Bedrock Fonts')}>
                      {BEDROCK_FONTS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {tr(lang, f.labelTh, f.labelEn)}
                        </option>
                      ))}
                    </optgroup>
                    {customFonts.length > 0 && (
                      <optgroup label={tr(lang, 'ฟอนต์ที่นำเข้าเอง (.ttf/.otf)', 'Imported Custom Fonts')}>
                        {customFonts.map((cf) => (
                          <option key={cf.id} value={cf.fontName}>
                            ★ {cf.name} ({cf.fileName})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <label className="btn btn-sm" style={{ width: '100%', justifyContent: 'center' }}>
                  <Upload size={13} strokeWidth={1.75} />
                  <span>{tr(lang, 'เพิ่มฟอนต์ของตัวเอง (.ttf แนะนำ / .otf)', 'Import Custom Font (.ttf / .otf)')}</span>
                  <input
                    type="file"
                    accept=".ttf,.otf,font/ttf,font/otf"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void handleImportCustomFont(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>

                {customFonts.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {customFonts.map((cf) => (
                      <div
                        key={cf.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          padding: '5px 8px',
                          borderRadius: 6,
                          background: 'var(--bg-surface)',
                          border:
                            config.fontType === cf.fontName
                              ? '1px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                        }}
                      >
                        <button
                          type="button"
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--text-primary)',
                            textAlign: 'left',
                            cursor: 'pointer',
                            flex: 1,
                            minWidth: 0,
                            padding: 0,
                          }}
                          onClick={() => patch({ fontType: cf.fontName })}
                        >
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              fontFamily: `"${cf.fontName}", var(--font-sans)`,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {cf.name} · ตัวอย่าง AaBb 123
                          </div>
                          <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                            {cf.fileName} → {cf.fontName}
                          </div>
                        </button>
                        <button
                          type="button"
                          className="icon-btn-plain danger"
                          title={tr(lang, 'ลบฟอนต์นี้', 'Remove font')}
                          onClick={() => handleRemoveCustomFont(cf)}
                        >
                          <Trash2 size={13} strokeWidth={1.75} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="field">
                  <label className="field-label">{tr(lang, 'การจัดแนวข้อความเริ่มต้น', 'Default Text Alignment')}</label>
                  <div className="align-btn-group">
                    {(['left', 'center', 'right'] as GuiTextAlign[]).map((a) => (
                      <button
                        key={a}
                        type="button"
                        className={`align-btn ${(config.defaultTextAlign || 'left') === a ? 'active' : ''}`}
                        onClick={() => patch({ defaultTextAlign: a })}
                      >
                        {a === 'left' && <AlignLeft size={12} />}
                        {a === 'center' && <AlignCenter size={12} />}
                        {a === 'right' && <AlignRight size={12} />}
                        <span>
                          {a === 'left'
                            ? tr(lang, 'ซ้าย', 'Left')
                            : a === 'center'
                              ? tr(lang, 'กลาง', 'Center')
                              : tr(lang, 'ขวา', 'Right')}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <label className="field-label">{tr(lang, 'ทิศทางการเรียงข้อความหลัก', 'Default Text Direction')}</label>
                  <div className="align-btn-group">
                    {(
                      [
                        { id: 'ltr', th: 'ซ้าย → ขวา (LTR)', en: 'Left → Right (LTR)' },
                        { id: 'rtl', th: 'ขวา → ซ้าย (RTL)', en: 'Right → Left (RTL)' },
                      ] as Array<{ id: GuiTextDirection; th: string; en: string }>
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className={`align-btn ${(config.defaultTextDirection || 'ltr') === d.id ? 'active' : ''}`}
                        onClick={() => patch({ defaultTextDirection: d.id })}
                      >
                        {tr(lang, d.th, d.en)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="toggle-row">
                  <span>{tr(lang, 'เปิดแถบ Gradient ด้านซ้าย', 'Left Gradient Renderer')}</span>
                  <input
                    type="checkbox"
                    checked={config.useGradientRenderer}
                    onChange={(e) => patch({ useGradientRenderer: e.target.checked })}
                  />
                </div>
                <div className="toggle-row">
                  <span>{tr(lang, 'แสดงพิกัด Chunk', 'Show Chunk Position')}</span>
                  <input
                    type="checkbox"
                    checked={config.enableChunkPosition}
                    onChange={(e) => patch({ enableChunkPosition: e.target.checked })}
                  />
                </div>
                <div className="toggle-row">
                  <span>{tr(lang, 'ไฮไลต์ช่องไอเทมที่เลือก', 'Highlight Selected Items')}</span>
                  <input
                    type="checkbox"
                    checked={config.enableHighlightItems}
                    onChange={(e) => patch({ enableHighlightItems: e.target.checked })}
                  />
                </div>
                <div className="toggle-row">
                  <span>{tr(lang, 'ซ่อนข้อความ Enchanted ที่รกจอ', 'Hide Cluttered Enchanted Text')}</span>
                  <input
                    type="checkbox"
                    checked={config.hideEnchantedText}
                    onChange={(e) => patch({ hideEnchantedText: e.target.checked })}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {GUI_SCREEN_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`screen-cat-chip ${screenCategory === cat.id ? 'active' : ''}`}
                    onClick={() => setScreenCategory(cat.id)}
                  >
                    {pickText(lang, cat.label)}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowVanillaLibrary(true)}
                title={tr(
                  lang,
                  'เปิดดูตัวอย่างและแก้ไขไฟล์ UI ทั้งหมดจากเกม Minecraft Bedrock',
                  'Browse and customize ALL vanilla Minecraft Bedrock UI files',
                )}
              >
                <Layers size={13} strokeWidth={1.75} />
                <span>
                  {tr(lang, 'คลัง UI จากเกมทั้งหมด', 'All Game UIs')}
                  {vanillaGameData ? ` (${vanillaGameData.vanillaUiFiles.length})` : ''}
                </span>
                {activeCustomOverrides.length > 0 && (
                  <span className="tag tag-success" style={{ padding: '0 5px', fontSize: 10 }}>
                    +{activeCustomOverrides.length}
                  </span>
                )}
              </button>
            </div>

            <div
              className="screen-tabs-bar"
              role="tablist"
              aria-label={tr(lang, 'เลือกหน้า GUI ที่ต้องการแก้ไข', 'Select GUI Screen')}
            >
              {filteredScreens.map((meta) => {
                const isActive = meta.id === activeScreenId;
                const isEnabled = screens[meta.id].enabled;
                return (
                  <button
                    key={meta.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`screen-tab-pill ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectScreen(meta.id)}
                  >
                    <span className={`screen-status-dot ${isEnabled ? 'on' : ''}`} />
                    <span>{pickText(lang, meta.shortLabel)}</span>
                  </button>
                );
              })}
            </div>

            {currentScreenMeta.pairedScreenId && (
              <div className="profile-pair-banner">
                <div style={{ fontSize: 12, fontWeight: 600 }}>
                  {tr(
                    lang,
                    'รองรับทั้ง Classic (PC) และ Pocket (มือถือ) — ปรับแต่งและส่งออกได้พร้อมกันทั้ง 2 โหมด:',
                    'Both Classic (PC) & Pocket (Mobile) supported — edit and export both profiles:',
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(() => {
                    const pairIds: GuiScreenId[] =
                      currentScreenMeta.uiProfile === 'pocket'
                        ? [currentScreenMeta.pairedScreenId!, activeScreenId]
                        : [activeScreenId, currentScreenMeta.pairedScreenId!];
                    return pairIds.map((pid) => {
                      const pMeta = getScreenMeta(pid);
                      const isCur = pid === activeScreenId;
                      const isPocket = pMeta.uiProfile === 'pocket';
                      const isOn = screens[pid].enabled;
                      return (
                        <button
                          key={pid}
                          type="button"
                          className={`btn btn-sm ${isCur ? 'btn-primary' : ''}`}
                          onClick={() => handleSelectScreen(pid)}
                        >
                          <span className={`screen-status-dot ${isOn ? 'on' : ''}`} />
                          {isPocket ? <Smartphone size={12} /> : <Monitor size={12} />}
                          <span>
                            {isPocket ? 'Pocket UI' : 'Classic UI'} ({pMeta.bedrockFile.replace(/^ui\//, '')})
                          </span>
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            {activeScreenId === 'settings_screen' && vanillaGameData && (
              <div className="profile-pair-banner">
                <div style={{ fontSize: 12 }}>
                  <strong>{tr(lang, 'ดึงตัวเลือกตั้งค่าจริงจากเกม:', 'Live Game Settings Loaded:')}</strong>{' '}
                  {tr(
                    lang,
                    `${vanillaGameData.settingsCatalog.length} หมวดหมู่ · ${vanillaGameData.settingsCatalog.reduce((sum, c) => sum + c.options.length, 0)} ตัวเลือก (คลิกชื่อหมวดหมู่ในพรีวิวเพื่อดูตัวเลือกทั้งหมด)`,
                    `${vanillaGameData.settingsCatalog.length} categories · ${vanillaGameData.settingsCatalog.reduce((sum, c) => sum + c.options.length, 0)} options (click any category in preview to inspect)`,
                  )}
                </div>
                <span className={`tag ${vanillaGameData.loadedFromGame ? 'tag-success' : 'tag-neutral'}`}>
                  {vanillaGameData.loadedFromGame
                    ? tr(lang, 'ดึงจาก Minecraft ในเครื่อง', 'Live from Minecraft')
                    : tr(lang, 'ฐานข้อมูลในตัว', 'Built-in Catalog')}
                </span>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 className="card-title">{pickText(lang, currentScreenMeta.label)}</h2>
                <span className="tag tag-neutral">
                  {tr(
                    lang,
                    'ลากเพื่อย้าย · ลากมุมเพื่อย่อ/ขยาย · ดับเบิลคลิกปุ่มเพื่อลองเปลี่ยนหน้า',
                    'Drag to move · Corner to resize · Double-click button to test jump',
                  )}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${showGrid ? 'btn-primary' : ''}`}
                  onClick={() => setShowGrid((v) => !v)}
                  title={tr(lang, 'แสดง/ซ่อนเส้นกริด', 'Toggle grid')}
                >
                  <Grid size={13} strokeWidth={1.75} />
                  <span>{tr(lang, 'กริด', 'Grid')}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${snapEnabled ? 'btn-primary' : ''}`}
                  onClick={() => setSnapEnabled((v) => !v)}
                  title={tr(
                    lang,
                    'ดูดติดเส้นกึ่งกลางและกริด (กด Shift ค้างเพื่อลากอิสระ)',
                    'Snap to center & grid (hold Shift for free drag)',
                  )}
                >
                  <Magnet size={13} strokeWidth={1.75} />
                  <span>{tr(lang, 'ดูดเส้น', 'Snap')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={undoStack.length === 0}
                  onClick={handleUndoLayout}
                >
                  <Undo2 size={13} strokeWidth={1.75} />
                  <span>Undo</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={handleResetScreen}>
                  <RotateCcw size={13} strokeWidth={1.75} />
                  <span>{tr(lang, 'รีเซ็ตหน้านี้', 'Reset Screen')}</span>
                </button>
              </div>
            </div>

            <NomeDesuLivePreview
              lang={lang}
              config={config}
              bgStaticUrl={bgStaticUrl}
              bgFrameUrls={bgFrameUrls}
              animOverlayFrameUrls={animOverlayUrls}
              loadingLogoUrl={loadingLogoPreview}
              vanillaTitleLogoUrl={vanillaGameData?.titleLogoDataUrl}
              customFontUrls={customFontUrls}
              settingsCatalog={vanillaGameData?.settingsCatalog}
              activeSettingsCatId={activeSettingsCatId}
              onSelectSettingsCat={setActiveSettingsCatId}
              screenId={activeScreenId}
              screenLayout={currentScreen}
              selectedWidgetId={selectedWidgetId}
              showGrid={showGrid}
              snapEnabled={snapEnabled}
              onSelectWidget={(id) => {
                setSelectedWidgetId(id);
                if (id) setInspectorTab('layout');
              }}
              onChangeWidget={(id, widgetPatch) => updateWidget(id, widgetPatch, false)}
              onBeforeDragStart={pushUndoSnapshot}
              onJumpScreen={(targetScreen) => {
                setScreenCategory('all');
                handleSelectScreen(targetScreen);
                onToast(
                  tr(
                    lang,
                    `สลับพรีวิวไปที่หน้า ${pickText(lang, getScreenMeta(targetScreen).label)}`,
                    `Preview jumped to ${pickText(lang, getScreenMeta(targetScreen).label)}`,
                  ),
                );
              }}
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {activeProject
                  ? tr(
                      lang,
                      `โปรเจกต์ที่เปิดอยู่: ${activeProject.name} · เปิดใช้งาน ${enabledScreens.length}/${GUI_SCREEN_CATALOG.length} หน้า`,
                      `Active project: ${activeProject.name} · ${enabledScreens.length}/${GUI_SCREEN_CATALOG.length} screens enabled`,
                    )
                  : tr(
                      lang,
                      `เปิดใช้งาน ${enabledScreens.length}/${GUI_SCREEN_CATALOG.length} หน้า — กด "บันทึก" เพื่อเก็บลงเครื่อง`,
                      `${enabledScreens.length}/${GUI_SCREEN_CATALOG.length} screens enabled — click Save to store locally`,
                    )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onNavigate('music_editor')}
                >
                  <Music size={14} strokeWidth={1.75} />
                  <span>{tr(lang, 'แต่งเพลงโปรเจกต์', 'Music Editor')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onNavigate('error_checker')}
                >
                  <ShieldAlert size={14} strokeWidth={1.75} />
                  <span>{tr(lang, 'ตรวจเช็ค Error', 'Error Checker')}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="card-compact">
            <div className="card-title-row" style={{ marginBottom: 10 }}>
              <span className="card-title" style={{ fontSize: 14 }}>
                {tr(
                  lang,
                  `ไฟล์ที่จะสร้างในแพ็ก (${enabledScreens.length} หน้า${activeCustomOverrides.length > 0 ? ` + ${activeCustomOverrides.length} Override` : ''})`,
                  `Generated Pack Files (${enabledScreens.length} screens${activeCustomOverrides.length > 0 ? ` + ${activeCustomOverrides.length} overrides` : ''})`,
                )}
              </span>
              {lastExportPath && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void window.peadded.openPath(lastExportPath)}
                >
                  {tr(lang, 'เปิดไฟล์ที่ส่งออกล่าสุด', 'Open Latest Export')}
                </button>
              )}
            </div>
            <div className="code-snippet">
{[
  `manifest.json  (v${config.version.join('.')} · author: ${config.author || 'PEADDED'})`,
  config.hasCustomPackIcon
    ? `pack_icon.png  (${tr(lang, 'รูปกำหนดเอง', 'custom image')})`
    : `pack_icon.png  (${tr(lang, 'สร้างอัตโนมัติ', 'auto-generated')})`,
  'ui/_ui_defs.json',
  'ui/_global_variables.json  (global dark & accent theme)',
  'nomedesu_config/config.json',
  'nomedesu_ui/nomedesu_common/nomedesu_button.json  (9-slice + align + LTR/RTL)',
  'textures/ui/*  (themed vanilla buttons, panels, borders & hotbar selector)',
  ...(customFonts.length > 0
    ? [
        'font/font_metadata.json  (vanilla + custom TTF/OTF fonts)',
        ...customFonts.map((f) => `nomedesu_res/nomedesu_font/${f.fileName}  (${f.fontName})`),
      ]
    : []),
  ...(config.loadingLogoMode === 'image' && (loadingLogoPreview || config.hasCustomLoadingLogo)
    ? ['nomedesu_res/nomedesu_logo/loading_logo.png  (custom loading logo)']
    : []),
  ...enabledScreens.map((m) =>
    ['start_screen', 'pause_screen', 'death_screen', 'progress_screen'].includes(m.id)
      ? `${m.bedrockFile}  ->  ${m.nomedesuFile}`
      : `${m.bedrockFile}  (native + themed bg${m.uiProfile ? ` · ${m.uiProfile}` : ''})`,
  ),
  ...activeCustomOverrides.map((o) => `${o.relPath}  (custom vanilla UI override)`),
  bgType === 'video' || bgType === 'gif'
    ? `nomedesu_background/nomedesu_background_frame/0_frame.png .. ${Math.max(1, bgFrameUrls.length || config.bgMediaFrameCount || config.frameCount) - 1}_frame.png  (${bgType.toUpperCase()})`
    : bgType === 'image'
      ? `nomedesu_background/nomedesu_background_static.png  (${tr(lang, 'รูปกำหนดเอง', 'custom image')})`
      : config.useBackgroundAnimation && config.animePreset !== 'static_custom'
        ? `nomedesu_background/nomedesu_background_frame/0_frame.png .. ${config.frameCount - 1}_frame.png`
        : 'nomedesu_background/nomedesu_background_static.png',
  ...(config.customAnimEnabled && (animOverlayUrls.length > 0 || (config.customAnimFrameCount || 0) > 0)
    ? [
        `nomedesu_background/nomedesu_overlay_frame/0_frame.png .. ${Math.max(1, animOverlayUrls.length || config.customAnimFrameCount || 1) - 1}_frame.png  (Green Screen RGBA)`,
      ]
    : []),
].join('\n')}
            </div>
          </div>
        </div>
      </div>

      {showVanillaLibrary && (
        <VanillaUiLibraryModal
          lang={lang}
          vanillaData={vanillaGameData}
          customOverrides={config.customUiOverrides || {}}
          onSaveOverride={handleSaveVanillaOverride}
          onRemoveOverride={handleRemoveVanillaOverride}
          onJumpVisualScreen={(targetScreen) => {
            setScreenCategory('all');
            handleSelectScreen(targetScreen);
          }}
          onClose={() => setShowVanillaLibrary(false)}
          onToast={onToast}
        />
      )}
    </div>
  );
}
