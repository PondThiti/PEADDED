import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Compass,
  EyeOff,
  Globe,
  Heart,
  HelpCircle,
  Home,
  Image as ImageIcon,
  LogOut,
  Mail,
  Move,
  Play,
  Plus,
  RotateCcw,
  Send,
  Settings,
  ShoppingBag,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import {
  getButtonActionMeta,
  getDefaultGridDims,
  getScreenMeta,
  getWidgetLocalizedButtons,
  getWidgetLocalizedLabel,
  getWidgetLocalizedSubtitle,
  getWidgetLocalizedText,
  type GuiButtonIconId,
  type GuiScreenId,
  type GuiScreenLayout,
  type GuiWidgetLayout,
} from '../../shared/guiScreens';
import { pickText, tr } from '../../shared/i18n';
import type {
  AppLanguage,
  GameSettingsCategory,
  GuiButtonStyle,
  GuiConfig,
  GuiTextAlign,
  GuiTextDirection,
} from '../../shared/types';

interface NomeDesuLivePreviewProps {
  lang: AppLanguage;
  config: GuiConfig;
  bgStaticUrl?: string;
  bgFrameUrls: string[];
  animOverlayFrameUrls: string[];
  loadingLogoUrl?: string;
  vanillaTitleLogoUrl?: string;
  customFontUrls?: Record<string, string>;
  settingsCatalog?: GameSettingsCategory[];
  activeSettingsCatId?: string;
  onSelectSettingsCat?: (catId: string) => void;
  screenId: GuiScreenId;
  screenLayout: GuiScreenLayout;
  selectedWidgetId: string | null;
  showGrid: boolean;
  snapEnabled: boolean;
  onSelectWidget: (widgetId: string | null) => void;
  onChangeWidget: (widgetId: string, patch: Partial<GuiWidgetLayout>) => void;
  onBeforeDragStart: () => void;
  onJumpScreen: (targetScreen: GuiScreenId) => void;
}

interface DragState {
  mode: 'move' | 'resize';
  widgetId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
}

function parseHexRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const full =
    c.length === 3
      ? c
          .split('')
          .map((x) => x + x)
          .join('')
      : c.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [59, 130, 246];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function preloadImages(urls: string[]): HTMLImageElement[] {
  return urls.map((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => {
        // ignore decode warning
      });
    }
    return img;
  });
}

function drawFitted(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  mode: 'cover' | 'contain',
): void {
  if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return;
  const scale =
    mode === 'cover'
      ? Math.max(width / img.naturalWidth, height / img.naturalHeight)
      : Math.min(width / img.naturalWidth, height / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

function alignToFlex(align: GuiTextAlign): 'flex-start' | 'center' | 'flex-end' {
  if (align === 'center') return 'center';
  if (align === 'right') return 'flex-end';
  return 'flex-start';
}

export function NomeDesuLivePreview({
  lang,
  config,
  bgStaticUrl,
  bgFrameUrls,
  animOverlayFrameUrls,
  loadingLogoUrl,
  vanillaTitleLogoUrl,
  customFontUrls,
  settingsCatalog,
  activeSettingsCatId,
  onSelectSettingsCat,
  screenId,
  screenLayout,
  selectedWidgetId,
  showGrid,
  snapEnabled,
  onSelectWidget,
  onChangeWidget,
  onBeforeDragStart,
  onJumpScreen,
}: NomeDesuLivePreviewProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const loadedFacesRef = useRef<Map<string, { url: string; face: FontFace }>>(new Map());
  const [fontRevision, setFontRevision] = useState(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [guides, setGuides] = useState<{ xCenter: boolean; yCenter: boolean }>({
    xCenter: false,
    yCenter: false,
  });

  const screenMeta = getScreenMeta(screenId);

  // Load user-imported custom TTF/OTF fonts into document.fonts for authentic live preview
  useEffect(() => {
    let cancelled = false;
    const urls = customFontUrls || {};
    const currentEntries = Object.entries(urls);

    // Clean up removed fonts
    for (const [family, existing] of loadedFacesRef.current.entries()) {
      if (urls[family] !== existing.url) {
        try {
          document.fonts.delete(existing.face);
        } catch {
          // ignore
        }
        loadedFacesRef.current.delete(family);
      }
    }

    const loadAll = async () => {
      let changed = false;
      for (const [family, dataUrl] of currentEntries) {
        if (!dataUrl || loadedFacesRef.current.has(family)) continue;
        try {
          const face = new FontFace(family, `url("${dataUrl}")`);
          await face.load();
          if (cancelled) return;
          document.fonts.add(face);
          loadedFacesRef.current.set(family, { url: dataUrl, face });
          changed = true;
        } catch {
          // ignore invalid font binary
        }
      }
      if (changed && !cancelled) {
        setFontRevision((v) => v + 1);
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [customFontUrls]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const bgImages = preloadImages(bgFrameUrls);
    const overlayImages = preloadImages(animOverlayFrameUrls);
    let customImg: HTMLImageElement | null = null;
    const staticSource = bgStaticUrl || config.customBgDataUrl;
    if (staticSource) {
      const img = new Image();
      img.src = staticSource;
      customImg = img;
    }

    const width = 640;
    const height = 360;
    canvas.width = width;
    canvas.height = height;

    const palettes = {
      sakura_drift: { top: '#1c1524', bottom: '#382235', particle: '#f9b4cb' },
      night_sky: { top: '#0c1324', bottom: '#172844', particle: '#bfdbfe' },
      amber_dusk: { top: '#241712', bottom: '#4a2a1b', particle: '#fcd38d' },
      snow_petals: { top: '#131b26', bottom: '#233144', particle: '#e2effc' },
      static_custom: { top: '#12161e', bottom: '#1d2432', particle: config.accentHex },
    };

    const pal = palettes[config.animePreset] || palettes.sakura_drift;
    const [ar, ag, ab] = parseHexRgb(config.accentHex);

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 47) % width,
      y: (i * 29) % height,
      r: i % 4 === 0 ? 4 : 2.5,
      phase: i * 0.65,
    }));

    let phase = 0;
    let elapsedSec = 0;
    let lastTime = performance.now();
    let lastReadyBgImg: HTMLImageElement | null = null;

    const drawInGameScene = () => {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.64);
      sky.addColorStop(0, '#1e3556');
      sky.addColorStop(1, '#4b7699');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = 'rgba(236, 244, 255, 0.22)';
      ctx.fillRect(54, 34, 88, 16);
      ctx.fillRect(280, 48, 110, 18);
      ctx.fillRect(490, 28, 92, 14);

      ctx.fillStyle = '#2d474f';
      ctx.fillRect(0, 175, 160, 185);
      ctx.fillRect(140, 150, 180, 210);
      ctx.fillRect(300, 168, 190, 192);
      ctx.fillRect(470, 140, 170, 220);

      ctx.fillStyle = '#3c5e42';
      ctx.fillRect(0, 225, width, 135);
      ctx.fillStyle = '#4e774e';
      ctx.fillRect(0, 225, width, 16);

      if (screenId === 'hud_screen') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(width / 2 - 7, height / 2 - 1, 14, 2);
        ctx.fillRect(width / 2 - 1, height / 2 - 7, 2, 14);
      }
    };

    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      elapsedSec += dt;

      const bgDur = Math.max(0.015, config.frameDuration);
      const speedScale = 0.04 / bgDur;
      if (config.useBackgroundAnimation && config.animePreset !== 'static_custom') {
        phase += dt * speedScale;
      }

      const hasVideoOrGifBg =
        (config.bgMediaType === 'video' || config.bgMediaType === 'gif') && bgImages.length > 0;

      if (screenMeta.isInGameOverlay && !screenLayout.useAnimeBg) {
        drawInGameScene();
      } else {
        if (hasVideoOrGifBg) {
          const n = bgImages.length;
          const usePingPong = config.bgLoopMode === 'pingpong' && n >= 3;
          const seqLen = usePingPong ? n * 2 - 2 : n;
          const cycleSec = seqLen * bgDur;
          const cyclePos = cycleSec > 0 ? (elapsedSec % cycleSec) / bgDur : 0;
          const rawStep = Math.floor(cyclePos) % seqLen;
          const frameIdx = usePingPong && rawStep >= n ? seqLen - rawStep : rawStep;
          const img = bgImages[frameIdx];
          if (img && img.complete && img.naturalWidth > 0) {
            lastReadyBgImg = img;
          }
          const drawImg =
            (img && img.complete && img.naturalWidth > 0 ? img : null) ||
            lastReadyBgImg ||
            (customImg && customImg.complete && customImg.naturalWidth > 0 ? customImg : null);
          ctx.fillStyle = '#0e1117';
          ctx.fillRect(0, 0, width, height);
          if (drawImg) {
            drawFitted(ctx, drawImg, width, height, 'cover');
          }
        } else if (customImg && customImg.complete && customImg.naturalWidth > 0) {
          drawFitted(ctx, customImg, width, height, 'cover');
        } else {
          const grad = ctx.createLinearGradient(0, 0, 0, height);
          grad.addColorStop(0, pal.top);
          grad.addColorStop(1, pal.bottom);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);

          ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, 0.16)`;
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 16) {
            const y =
              height * 0.72 +
              Math.sin((x / width) * Math.PI * 3 + phase * 1.4) * 12 +
              Math.cos((x / width) * Math.PI * 5 - phase) * 5;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fill();
        }

        if (!hasVideoOrGifBg && config.useBackgroundAnimation && config.animePreset !== 'static_custom') {
          for (const p of particles) {
            const px = (p.x + phase * 44 + Math.sin(phase * 1.6 + p.phase) * 14) % width;
            const py = (p.y + phase * 34) % height;
            ctx.save();
            ctx.translate(px < 0 ? px + width : px, py < 0 ? py + height : py);
            ctx.rotate(phase + p.phase);
            ctx.fillStyle = pal.particle;
            ctx.globalAlpha = 0.78;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        if (config.customAnimEnabled && overlayImages.length > 0) {
          const ovDur = Math.max(0.015, config.customAnimFrameDuration || 0.05);
          const ovIdx = Math.floor(elapsedSec / ovDur) % overlayImages.length;
          const ovImg = overlayImages[ovIdx];
          drawFitted(
            ctx,
            ovImg,
            width,
            height,
            config.customAnimFit === 'cover' ? 'cover' : 'contain',
          );
        }

        if (config.useGradientRenderer) {
          const leftGrad = ctx.createLinearGradient(0, 0, width * 0.5, 0);
          leftGrad.addColorStop(
            0,
            `rgba(${Math.round(ar * 0.25)}, ${Math.round(ag * 0.25)}, ${Math.round(ab * 0.25)}, ${config.gradientAlpha})`,
          );
          leftGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = leftGrad;
          ctx.fillRect(0, 0, width * 0.52, height);
        }
      }

      const overlayAlpha = screenMeta.isInGameOverlay
        ? screenLayout.bgAlpha
        : Math.max(screenLayout.bgAlpha * 0.5, config.blackOverlayAlpha * 0.45);
      if (overlayAlpha > 0.01) {
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.85, overlayAlpha).toFixed(2)})`;
        ctx.fillRect(0, 0, width, height);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    animOverlayFrameUrls,
    bgFrameUrls,
    bgStaticUrl,
    config.accentHex,
    config.animePreset,
    config.bgLoopMode,
    config.bgMediaType,
    config.blackOverlayAlpha,
    config.customAnimEnabled,
    config.customAnimFit,
    config.customAnimFrameDuration,
    config.customBgDataUrl,
    config.frameDuration,
    config.gradientAlpha,
    config.useBackgroundAnimation,
    config.useGradientRenderer,
    screenId,
    screenLayout.bgAlpha,
    screenLayout.useAnimeBg,
    screenMeta.isInGameOverlay,
  ]);

  const startPointerInteraction = (
    e: React.PointerEvent<HTMLElement>,
    widget: GuiWidgetLayout,
    mode: 'move' | 'resize',
  ) => {
    e.stopPropagation();
    e.preventDefault();
    onSelectWidget(widget.id);
    onBeforeDragStart();
    dragRef.current = {
      mode,
      widgetId: widget.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: widget.x,
      origY: widget.y,
      origW: widget.w,
      origH: widget.h,
    };
    setDraggingId(widget.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || !stage) return;

    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    const shouldSnap = snapEnabled && !e.shiftKey;

    if (drag.mode === 'move') {
      let nextX = Math.max(0, Math.min(100 - drag.origW, drag.origX + dxPct));
      let nextY = Math.max(0, Math.min(100 - drag.origH, drag.origY + dyPct));

      let xCenter = false;
      let yCenter = false;

      if (shouldSnap) {
        const centerX = nextX + drag.origW / 2;
        const centerY = nextY + drag.origH / 2;
        if (Math.abs(centerX - 50) <= 1.4) {
          nextX = 50 - drag.origW / 2;
          xCenter = true;
        } else {
          nextX = Math.round(nextX);
        }
        if (Math.abs(centerY - 50) <= 1.4) {
          nextY = 50 - drag.origH / 2;
          yCenter = true;
        } else {
          nextY = Math.round(nextY);
        }
      }

      setGuides({ xCenter, yCenter });
      onChangeWidget(drag.widgetId, { x: round1(nextX), y: round1(nextY) });
    } else {
      let nextW = Math.max(8, Math.min(100 - drag.origX, drag.origW + dxPct));
      let nextH = Math.max(6, Math.min(100 - drag.origY, drag.origH + dyPct));
      if (shouldSnap) {
        nextW = Math.round(nextW);
        nextH = Math.round(nextH);
      }
      onChangeWidget(drag.widgetId, { w: round1(nextW), h: round1(nextH) });
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDraggingId(null);
    setGuides({ xCenter: false, yCenter: false });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!selectedWidgetId) return;
    const w = screenLayout.widgets[selectedWidgetId];
    if (!w) return;
    const step = e.shiftKey ? 0.5 : 1;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChangeWidget(w.id, { x: round1(Math.max(0, w.x - step)) });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChangeWidget(w.id, { x: round1(Math.min(100 - w.w, w.x + step)) });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChangeWidget(w.id, { y: round1(Math.max(0, w.y - step)) });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChangeWidget(w.id, { y: round1(Math.min(100 - w.h, w.y + step)) });
    }
  };

  const customFontNames = new Set((config.customFonts || []).map((f) => f.fontName));

  const resolveFontFamily = (rawFont?: string): string => {
    const f = (rawFont || config.fontType || 'smooth').trim();
    if (customFontNames.has(f)) {
      return `"${f}", var(--font-sans)`;
    }
    if (f === 'default' || f === 'ComicRelief') {
      return 'var(--font-mono)';
    }
    if (f === 'MinecraftTen' || f === 'SamsungOne700') {
      return '"Segoe UI", "Inter", sans-serif';
    }
    return 'var(--font-sans)';
  };

  const globalFontStack = resolveFontFamily(config.fontType);
  const globalAlign: GuiTextAlign = config.defaultTextAlign || 'left';
  const globalDir: GuiTextDirection = config.defaultTextDirection || 'ltr';

  const renderActionIcon = (icon: GuiButtonIconId, color: string) => {
    const props = { size: 11, strokeWidth: 1.85, color, style: { flexShrink: 0 } };
    switch (icon) {
      case 'play':
      case 'resume':
        return <Play {...props} />;
      case 'settings':
        return <Settings {...props} />;
      case 'store':
        return <ShoppingBag {...props} />;
      case 'skin':
        return <User {...props} />;
      case 'achievements':
        return <Trophy {...props} />;
      case 'create':
        return <Plus {...props} />;
      case 'friends':
        return <Users {...props} />;
      case 'servers':
        return <Globe {...props} />;
      case 'quit':
      case 'exit':
        return <LogOut {...props} />;
      case 'respawn':
        return <RotateCcw {...props} />;
      case 'menu':
        return <Home {...props} />;
      case 'back':
        return <ArrowLeft {...props} />;
      case 'invite':
        return <Mail {...props} />;
      case 'help':
        return <HelpCircle {...props} />;
      default:
        return null;
    }
  };

  const buttonStyle: GuiButtonStyle = config.buttonStyle || 'glass';

  const renderWidgetBody = (w: GuiWidgetLayout, isSelected: boolean) => {
    const accent = w.color || config.accentHex;
    const localizedText = getWidgetLocalizedText(screenId, w, lang);
    const items = localizedText.split('|').filter(Boolean);
    const widgetFont = resolveFontFamily(w.fontType);
    const align: GuiTextAlign = w.textAlign || globalAlign;
    const dir: GuiTextDirection = w.textDirection || globalDir;
    const isRtl = dir === 'rtl';

    switch (w.kind) {
      case 'logo': {
        const mode = config.loadingLogoMode || 'default';
        const logoAlign: GuiTextAlign = config.loadingLogoAlign || w.textAlign || 'center';
        const logoScale = config.loadingLogoFontScale ?? 2.2;
        const logoColor = config.loadingLogoColor || w.color || '#ffffff';
        const logoText = (config.loadingLogoText || 'MINECRAFT').trim() || 'MINECRAFT';

        if (mode === 'hidden') {
          return (
            <div
              className="widget-inner-title"
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                border: isSelected ? '1px dashed rgba(255,255,255,0.35)' : '1px dashed rgba(255,255,255,0.12)',
                borderRadius: 6,
                background: isSelected ? 'rgba(15, 20, 30, 0.45)' : 'transparent',
                fontFamily: widgetFont,
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 10.5,
                  color: 'rgba(203, 213, 225, 0.72)',
                }}
              >
                <EyeOff size={12} strokeWidth={1.75} />
                <span>{tr(lang, 'ซ่อนโลโก้ Minecraft แล้ว', 'Minecraft Logo Hidden')}</span>
              </span>
            </div>
          );
        }

        if (mode === 'image') {
          return (
            <div
              className="widget-inner-title"
              style={{
                alignItems: alignToFlex(logoAlign),
                justifyContent: 'center',
                padding: 2,
                fontFamily: widgetFont,
              }}
            >
              {loadingLogoUrl ? (
                <img
                  src={loadingLogoUrl}
                  alt="Loading Logo"
                  draggable={false}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '100%',
                    objectFit: 'contain',
                    pointerEvents: 'none',
                  }}
                />
              ) : (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 8,
                    background: 'rgba(15, 20, 30, 0.72)',
                    border: `1px dashed ${accent}`,
                    color: '#e2e8f0',
                    fontSize: 11,
                  }}
                >
                  <ImageIcon size={13} strokeWidth={1.75} color={accent} />
                  <span>{tr(lang, 'อัปโหลดรูปโลโก้ทางซ้าย', 'Upload custom logo on left')}</span>
                </div>
              )}
            </div>
          );
        }

        if (mode === 'text') {
          return (
            <div
              className="widget-inner-title"
              style={{
                alignItems: alignToFlex(logoAlign),
                textAlign: logoAlign,
                direction: dir,
                fontFamily: widgetFont,
              }}
            >
              <div
                style={{
                  fontSize: Math.max(12, Math.min(34, Math.round(11 * logoScale))),
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: logoColor,
                  textShadow: '0 2px 10px rgba(0,0,0,0.75)',
                  lineHeight: 1.1,
                  width: '100%',
                  textAlign: logoAlign,
                }}
              >
                {logoText}
              </div>
            </div>
          );
        }

        // Default vanilla Minecraft logo
        return (
          <div
            className="widget-inner-title"
            style={{
              alignItems: alignToFlex(logoAlign),
              justifyContent: 'center',
              padding: 2,
              fontFamily: widgetFont,
            }}
          >
            {vanillaTitleLogoUrl ? (
              <img
                src={vanillaTitleLogoUrl}
                alt="Minecraft"
                draggable={false}
                style={{
                  maxWidth: '94%',
                  maxHeight: '94%',
                  objectFit: 'contain',
                  pointerEvents: 'none',
                  filter: 'drop-shadow(0 3px 8px rgba(0,0,0,0.65))',
                }}
              />
            ) : (
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 900,
                  letterSpacing: '0.12em',
                  color: '#e5e7eb',
                  textShadow: '0 3px 0 #374151, 0 5px 12px rgba(0,0,0,0.75)',
                }}
              >
                MINECRAFT
              </div>
            )}
          </div>
        );
      }

      case 'title': {
        const displayTitle =
          screenId === 'start_screen' &&
          (w.text === undefined || w.text === 'NomeDesu UI' || w.text === 'GrangGlamTud UI')
            ? config.packName || 'GrangGlamTud UI'
            : items[0] ?? '';

        // Resolve editable subtitle: NEVER hardcode v1.0.0 · PEADDED Creator on death or other screens!
        let displaySubtitle = '';
        const isStartDefaultSub =
          screenId === 'start_screen' &&
          (w.subtitle === undefined || w.subtitle === 'v1.0.0 · PEADDED Creator');
        if (isStartDefaultSub) {
          displaySubtitle = `v${config.version.join('.')} · ${config.author || 'GrangGlamTud Studio'}`;
        } else {
          displaySubtitle = getWidgetLocalizedSubtitle(screenId, w, lang);
        }

        return (
          <div
            className="widget-inner-title"
            style={{
              textAlign: align,
              alignItems: alignToFlex(align),
              direction: dir,
              fontFamily: widgetFont,
            }}
          >
            <div
              style={{
                fontSize: screenId === 'death_screen' ? 20 : 16,
                fontWeight: 700,
                color: accent,
                lineHeight: 1.15,
                width: '100%',
                textAlign: align,
                textShadow: '0 2px 6px rgba(0,0,0,0.6)',
              }}
            >
              {displayTitle}
            </div>
            {displaySubtitle.trim().length > 0 && (
              <div
                style={{
                  fontSize: 10.5,
                  color: '#cbd5e1',
                  marginTop: 3,
                  width: '100%',
                  textAlign: align,
                  textShadow: '0 1px 4px rgba(0,0,0,0.6)',
                }}
              >
                {displaySubtitle}
              </div>
            )}
          </div>
        );
      }

      case 'settings_list': {
        const catalog = settingsCatalog || [];
        const activeCat =
          catalog.find((c) => c.id === activeSettingsCatId) || catalog[0] || null;
        const isSidebar = w.id === 'nav_sidebar' || w.text === 'sidebar';

        if (isSidebar) {
          return (
            <div
              className="widget-inner-panel"
              style={{ fontFamily: widgetFont, padding: '5px 6px', gap: 3 }}
            >
              <div
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  color: accent,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0 2px 2px',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <span>{tr(lang, 'หมวดตั้งค่าเกม', 'Game Settings')}</span>
                <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.8 }}>
                  {catalog.length}
                </span>
              </div>
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                {catalog.map((cat) => {
                  const isAct = activeCat?.id === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectSettingsCat?.(cat.id);
                      }}
                      style={{
                        border: isAct
                          ? `1px solid ${accent}`
                          : '1px solid rgba(255,255,255,0.06)',
                        background: isAct
                          ? 'rgba(59, 130, 246, 0.22)'
                          : 'rgba(255,255,255,0.03)',
                        color: isAct ? '#ffffff' : '#cbd5e1',
                        borderRadius: 4,
                        padding: '3px 6px',
                        fontSize: 9.5,
                        fontWeight: isAct ? 600 : 500,
                        textAlign: align,
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 4,
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {lang === 'th' ? cat.titleTh : cat.titleEn}
                      </span>
                      <span style={{ fontSize: 8.5, opacity: 0.65 }}>
                        {cat.options.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        // Settings Content Panel showing real options of the active game category
        return (
          <div
            className="widget-inner-panel"
            style={{ fontFamily: widgetFont, padding: '6px 8px', gap: 4, direction: dir }}
          >
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                color: accent,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                paddingBottom: 3,
              }}
            >
              <span>
                {activeCat
                  ? lang === 'th'
                    ? `${activeCat.titleTh} (${activeCat.titleEn})`
                    : activeCat.titleEn
                  : tr(lang, 'ตัวเลือกตั้งค่าเกม', 'Settings Options')}
              </span>
              {activeCat && (
                <span style={{ fontSize: 8.5, fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>
                  {activeCat.sourceFile}
                </span>
              )}
            </div>
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {(activeCat?.options || []).map((opt) => (
                <div
                  key={opt.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    padding: '3px 6px',
                    borderRadius: 4,
                    background:
                      opt.kind === 'header'
                        ? 'transparent'
                        : 'rgba(255,255,255,0.045)',
                    border:
                      opt.kind === 'header'
                        ? 'none'
                        : '1px solid rgba(255,255,255,0.06)',
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      fontSize: opt.kind === 'header' ? 9.5 : 9.5,
                      fontWeight: opt.kind === 'header' ? 700 : 500,
                      color: opt.kind === 'header' ? accent : '#e2e8f0',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {opt.label}
                  </span>

                  {opt.kind === 'toggle' && (
                    <span
                      style={{
                        width: 22,
                        height: 11,
                        borderRadius: 99,
                        background: opt.sampleValue === 'OFF' ? 'rgba(148,163,184,0.35)' : accent,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: opt.sampleValue === 'OFF' ? 'flex-start' : 'flex-end',
                        padding: '0 2px',
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: '#ffffff',
                        }}
                      />
                    </span>
                  )}

                  {opt.kind === 'slider' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          width: 44,
                          height: 4,
                          borderRadius: 99,
                          background: 'rgba(255,255,255,0.18)',
                          overflow: 'hidden',
                          display: 'inline-block',
                        }}
                      >
                        <span
                          style={{
                            width: '62%',
                            height: '100%',
                            background: accent,
                            display: 'block',
                          }}
                        />
                      </span>
                      <span style={{ fontSize: 8.5, fontFamily: 'var(--font-mono)', color: '#cbd5e1' }}>
                        {opt.sampleValue || '60%'}
                      </span>
                    </span>
                  )}

                  {opt.kind === 'dropdown' && (
                    <span
                      style={{
                        fontSize: 8.5,
                        padding: '1px 5px',
                        borderRadius: 3,
                        background: 'rgba(15,20,30,0.85)',
                        border: '1px solid rgba(255,255,255,0.18)',
                        color: '#e2e8f0',
                        flexShrink: 0,
                      }}
                    >
                      {opt.sampleValue || 'Default'} ▾
                    </span>
                  )}

                  {opt.kind === 'text' && (
                    <span
                      style={{
                        fontSize: 8.5,
                        padding: '1px 5px',
                        borderRadius: 3,
                        background: 'rgba(10,14,22,0.85)',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#94a3b8',
                        flexShrink: 0,
                      }}
                    >
                      {opt.sampleValue || '...'}
                    </span>
                  )}

                  {opt.kind === 'button' && (
                    <span
                      style={{
                        fontSize: 8.5,
                        padding: '1px 6px',
                        borderRadius: 3,
                        background: accent,
                        color: '#ffffff',
                        fontWeight: 600,
                        flexShrink: 0,
                      }}
                    >
                      {opt.sampleValue || 'Open'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'button_group': {
        const btns = getWidgetLocalizedButtons(screenId, w, lang);
        return (
          <div className="widget-inner-stack" style={{ fontFamily: widgetFont }}>
            {btns.map((btn, idx) => {
              const actionMeta = getButtonActionMeta(btn.action);
              const targetHint = pickText(lang, actionMeta.shortTarget);
              const isPrimary = idx === 0;
              const isSolidPrimary = buttonStyle === 'solid' && isPrimary;
              const isMinimal = buttonStyle === 'minimal';
              const iconColor = isSolidPrimary ? '#ffffff' : accent;

              const bgColor = isSolidPrimary
                ? accent
                : isMinimal
                  ? isPrimary
                    ? 'rgba(12, 16, 24, 0.72)'
                    : 'rgba(12, 16, 24, 0.48)'
                  : buttonStyle === 'solid'
                    ? 'rgba(22, 27, 38, 0.90)'
                    : isPrimary
                      ? 'rgba(15, 20, 30, 0.90)'
                      : 'rgba(18, 22, 30, 0.78)';

              const borderCol = isSolidPrimary
                ? 'rgba(255,255,255,0.45)'
                : isPrimary
                  ? accent
                  : isMinimal
                    ? 'rgba(255,255,255,0.14)'
                    : buttonStyle === 'solid'
                      ? 'rgba(220,228,244,0.42)'
                      : 'rgba(255,255,255,0.22)';

              const showAccentStripe =
                (buttonStyle === 'glass' && isPrimary) || (isMinimal && isPrimary);

              const effectiveAlign: GuiTextAlign =
                align === 'center' ? 'center' : isRtl ? 'right' : align;

              return (
                <div
                  key={btn.id || idx}
                  className="nomedesu-btn-mock"
                  onDoubleClick={(e) => {
                    if (actionMeta.previewScreen) {
                      e.stopPropagation();
                      onJumpScreen(actionMeta.previewScreen);
                    }
                  }}
                  title={
                    actionMeta.previewScreen
                      ? tr(
                          lang,
                          `ดับเบิลคลิกเพื่อทดสอบไปที่ ${pickText(lang, actionMeta.label)}`,
                          `Double-click to preview ${pickText(lang, actionMeta.label)}`,
                        )
                      : pickText(lang, actionMeta.label)
                  }
                  style={{
                    height: 'auto',
                    flex: 1,
                    minHeight: 22,
                    padding: '2px 8px',
                    fontSize: 11,
                    borderRadius: isMinimal ? 2 : 6,
                    borderColor: borderCol,
                    borderLeftWidth: !isRtl && showAccentStripe ? 3 : 1,
                    borderLeftColor: !isRtl && showAccentStripe ? accent : borderCol,
                    borderRightWidth: isRtl && showAccentStripe ? 3 : 1,
                    borderRightColor: isRtl && showAccentStripe ? accent : borderCol,
                    background: bgColor,
                    flexDirection: isRtl ? 'row-reverse' : 'row',
                    justifyContent:
                      effectiveAlign === 'center' ? 'center' : 'space-between',
                    position: 'relative',
                    boxShadow:
                      buttonStyle === 'solid'
                        ? 'inset 0 -2px 0 rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.18)'
                        : undefined,
                  }}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: alignToFlex(effectiveAlign),
                      flexDirection: isRtl ? 'row-reverse' : 'row',
                      gap: 5,
                      overflow: 'hidden',
                      flex: effectiveAlign === 'center' ? undefined : 1,
                    }}
                  >
                    {renderActionIcon(actionMeta.icon, iconColor)}
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        color: '#ffffff',
                        fontWeight: isPrimary ? 600 : 500,
                        textAlign: effectiveAlign,
                        direction: dir,
                      }}
                    >
                      {btn.label}
                    </span>
                  </span>
                  {effectiveAlign !== 'center' && (
                    <span className="btn-target-mini" style={{ flexDirection: isRtl ? 'row-reverse' : 'row' }}>
                      {btn.action !== 'none' && (
                        <>
                          {isRtl ? (
                            <ArrowLeft size={9} strokeWidth={2} />
                          ) : (
                            <ArrowRight size={9} strokeWidth={2} />
                          )}
                          <span>{targetHint}</span>
                        </>
                      )}
                      {btn.action === 'none' && <ChevronRight size={11} strokeWidth={1.75} />}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'hotbar':
        return (
          <div className="widget-inner-hotbar" style={{ fontFamily: widgetFont }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
              <div style={{ display: 'flex', gap: 2 }}>
                {Array.from({ length: 8 }).map((_, i) => (
                  <Heart key={i} size={9} strokeWidth={2} color="#ef4444" fill="#ef4444" />
                ))}
              </div>
              <div style={{ fontSize: 9, fontFamily: 'var(--font-mono)', color: '#86efac' }}>LV 24</div>
            </div>
            <div
              style={{
                height: 3,
                borderRadius: 2,
                background: 'rgba(15,20,28,0.8)',
                overflow: 'hidden',
                marginBottom: 4,
              }}
            >
              <div style={{ width: '68%', height: '100%', background: '#22c55e' }} />
            </div>
            <div className="hotbar-slots">
              {Array.from({ length: 9 }).map((_, i) => (
                <div
                  key={i}
                  className="hotbar-slot"
                  style={{
                    borderColor: i === 0 ? accent : 'rgba(255,255,255,0.2)',
                    background: i === 0 ? 'rgba(59,130,246,0.22)' : 'rgba(14,18,26,0.78)',
                  }}
                />
              ))}
            </div>
          </div>
        );

      case 'coords':
        return (
          <div
            className="widget-inner-badge"
            style={{
              justifyContent: alignToFlex(align),
              flexDirection: isRtl ? 'row-reverse' : 'row',
              gap: 6,
              fontFamily: widgetFont,
              direction: dir,
            }}
          >
            <Compass size={12} strokeWidth={1.75} color={accent} />
            <span style={{ fontSize: 10.5 }}>{items[0]}</span>
          </div>
        );

      case 'avatar': {
        const showFrame = w.avatarShowFrame !== false;
        const frameStyle = w.avatarFrameStyle || 'accent';
        const namePos = w.avatarNamePosition || 'bottom';
        const nameAlign: GuiTextAlign = w.textAlign || 'center';
        const displayName = items[0] ?? '';
        const flexDir: React.CSSProperties['flexDirection'] =
          namePos === 'top'
            ? 'column-reverse'
            : namePos === 'left'
              ? 'row-reverse'
              : namePos === 'right'
                ? 'row'
                : 'column';

        return (
          <div
            className="widget-inner-avatar"
            style={{
              fontFamily: widgetFont,
              direction: dir,
              flexDirection: flexDir,
              justifyContent: 'center',
              alignItems: 'center',
              padding: showFrame ? '6px 8px' : '2px 4px',
              background: showFrame ? 'rgba(16, 20, 29, 0.76)' : 'transparent',
              border: showFrame
                ? frameStyle === 'subtle'
                  ? '1px solid rgba(255, 255, 255, 0.22)'
                  : `1px solid ${accent}`
                : 'none',
              boxShadow: showFrame && frameStyle === 'accent' ? `inset 0 0 0 1px rgba(255,255,255,0.06)` : 'none',
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'rgba(255,255,255,0.08)',
                border: `1px solid ${accent}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <User size={18} strokeWidth={1.75} color={accent} />
            </div>
            {namePos !== 'hidden' && displayName.length > 0 && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: '#e2e8f0',
                  textShadow: '0 1px 4px rgba(0,0,0,0.8)',
                  textAlign: nameAlign,
                  width: namePos === 'left' || namePos === 'right' ? undefined : '100%',
                  maxWidth: namePos === 'left' || namePos === 'right' ? '48%' : '100%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {displayName}
              </span>
            )}
          </div>
        );
      }

      case 'grid': {
        const isPocket = screenMeta.uiProfile === 'pocket';
        const defaultDims = getDefaultGridDims(screenId, w.id);
        const cols = Math.max(1, Math.min(12, Math.round(w.gridCols || defaultDims.cols)));
        const rows = Math.max(1, Math.min(8, Math.round(w.gridRows || defaultDims.rows)));
        const cellCount = cols * rows;
        const uniformSize = config.uniformGridSlotSize ?? (isPocket ? 22 : 18);
        const uniformGap = config.uniformGridSlotGap ?? (isPocket ? 3 : 2);
        const slotPx = w.gridCustomStyle ? (w.gridSlotSize ?? uniformSize) : uniformSize;
        const gapPx = w.gridCustomStyle ? (w.gridSlotGap ?? uniformGap) : uniformGap;
        // Scale uniformly relative to stage width (cqw) so EVERY grid on the screen has identical square cells!
        const slotCqw = Number((Math.max(10, Math.min(34, slotPx)) * 0.255).toFixed(2));
        const gapCqw = Number((Math.max(0, Math.min(8, gapPx)) * 0.14).toFixed(2));
        const headerText = localizedText.split('|')[0] ?? '';

        return (
          <div className="widget-inner-panel" style={{ fontFamily: widgetFont, direction: dir }}>
            {(headerText.length > 0 || screenMeta.uiProfile || w.gridCustomStyle) && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 3,
                }}
              >
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    color: accent,
                    textAlign: align,
                    flex: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {headerText}
                </span>
                <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                  {w.gridCustomStyle && (
                    <span
                      style={{
                        fontSize: 8,
                        fontWeight: 700,
                        padding: '1px 4px',
                        borderRadius: 99,
                        background: 'rgba(245,158,11,0.2)',
                        color: '#fcd34d',
                        border: '1px solid rgba(245,158,11,0.45)',
                      }}
                    >
                      {cols}×{rows} · {slotPx}px
                    </span>
                  )}
                  {screenMeta.uiProfile && (
                    <span
                      style={{
                        fontSize: 8.5,
                        fontWeight: 700,
                        padding: '1px 5px',
                        borderRadius: 99,
                        background: isPocket ? 'rgba(34,197,94,0.18)' : 'rgba(59,130,246,0.2)',
                        color: isPocket ? '#86efac' : '#93c5fd',
                        border: `1px solid ${isPocket ? 'rgba(34,197,94,0.4)' : 'rgba(59,130,246,0.4)'}`,
                      }}
                    >
                      {isPocket ? 'POCKET' : 'CLASSIC'}
                    </span>
                  )}
                </div>
              </div>
            )}
            <div
              className="inv-grid-mock"
              style={{
                gridTemplateColumns: `repeat(${cols}, ${slotCqw}cqw)`,
                gridAutoRows: `${slotCqw}cqw`,
                gap: `${gapCqw}cqw`,
              }}
            >
              {Array.from({ length: cellCount }).map((_, i) => (
                <div
                  key={i}
                  className="inv-cell-mock"
                  style={{
                    width: `${slotCqw}cqw`,
                    height: `${slotCqw}cqw`,
                    borderColor: i === 0 ? accent : 'rgba(255,255,255,0.14)',
                    borderRadius: isPocket ? 4 : 2,
                  }}
                />
              ))}
            </div>
          </div>
        );
      }

      case 'chat_box':
        return (
          <div className="widget-inner-panel" style={{ gap: 3, fontFamily: widgetFont, direction: dir }}>
            {items.map((line, i) => (
              <div
                key={i}
                style={{
                  fontSize: 10,
                  color: '#e2e8f0',
                  background: 'rgba(10,14,20,0.45)',
                  padding: '2px 5px',
                  borderRadius: 4,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  textAlign: align,
                }}
              >
                {line}
              </div>
            ))}
          </div>
        );

      case 'input_bar':
        return (
          <div
            className="widget-inner-badge"
            style={{
              justifyContent: 'space-between',
              flexDirection: isRtl ? 'row-reverse' : 'row',
              fontFamily: widgetFont,
              direction: dir,
            }}
          >
            <span style={{ fontSize: 10.5, color: '#94a3b8', textAlign: align, flex: 1 }}>
              {items[0]}
            </span>
            <Send size={12} strokeWidth={1.75} color={accent} />
          </div>
        );

      case 'progress_bar':
        return (
          <div className="widget-inner-badge" style={{ padding: '4px 6px' }}>
            <div
              style={{
                width: '100%',
                height: 10,
                borderRadius: 99,
                background: 'rgba(15, 20, 30, 0.9)',
                border: '1px solid rgba(255,255,255,0.16)',
                overflow: 'hidden',
              }}
            >
              <div style={{ width: '64%', height: '100%', background: accent }} />
            </div>
          </div>
        );

      case 'badge':
        return (
          <div
            className="widget-inner-badge"
            style={{
              justifyContent: alignToFlex(align),
              fontFamily: widgetFont,
              direction: dir,
            }}
          >
            <span style={{ fontSize: 10.5, fontWeight: 600, color: '#e2e8f0', textAlign: align }}>
              {items[0]}
            </span>
          </div>
        );

      default:
        return (
          <div className="widget-inner-panel" style={{ fontFamily: widgetFont, direction: dir }}>
            {items.map((line, idx) => (
              <div
                key={idx}
                style={{
                  fontSize: 10.5,
                  fontWeight: idx === 0 ? 600 : 400,
                  color: idx === 0 ? accent : '#cbd5e1',
                  padding: '3px 6px',
                  borderRadius: 4,
                  background: idx === 0 ? 'transparent' : 'rgba(255,255,255,0.05)',
                  textAlign: align,
                }}
              >
                {line}
              </div>
            ))}
          </div>
        );
    }
  };

  const widgets = Object.values(screenLayout.widgets);

  return (
    <div
      ref={stageRef}
      tabIndex={0}
      data-font-rev={fontRevision}
      className={`gui-preview-stage interactive-stage ${showGrid ? 'with-grid' : ''}`}
      style={{ fontFamily: globalFontStack }}
      onPointerDown={() => onSelectWidget(null)}
      onKeyDown={handleKeyDown}
    >
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />

      {showGrid && <div className="stage-grid-overlay" aria-hidden="true" />}
      {guides.xCenter && <div className="stage-guide-v" aria-hidden="true" />}
      {guides.yCenter && <div className="stage-guide-h" aria-hidden="true" />}

      {!screenLayout.enabled && (
        <div className="stage-disabled-banner">
          {tr(
            lang,
            'หน้านี้ถูกปิดไว้ (จะไม่ถูกรวมตอนส่งออก) — เปิดสวิตช์ด้านซ้ายเพื่อรวมในแพ็ก',
            'This screen is disabled (excluded on export) — toggle it on in the left panel to include.',
          )}
        </div>
      )}

      {widgets.map((w) => {
        if (!w.visible) return null;
        const isSelected = selectedWidgetId === w.id;
        const isDragging = draggingId === w.id;
        const label = getWidgetLocalizedLabel(screenId, w, lang);
        return (
          <div
            key={w.id}
            className={`draggable-widget ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
            style={{
              left: `${w.x}%`,
              top: `${w.y}%`,
              width: `${w.w}%`,
              height: `${w.h}%`,
              opacity: w.opacity,
            }}
            onPointerDown={(e) => startPointerInteraction(e, w, 'move')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title={tr(lang, `${label} — ลากด้วยเมาส์เพื่อย้ายตำแหน่ง`, `${label} — Drag with mouse to reposition`)}
          >
            {isSelected && (
              <div className="widget-coord-pill">
                <Move size={10} strokeWidth={2} />
                <span>
                  {label} · {w.x}%, {w.y}% ({w.w}×{w.h}%)
                </span>
              </div>
            )}

            {renderWidgetBody(w, isSelected)}

            {isSelected && (
              <div
                className="widget-resize-handle"
                onPointerDown={(e) => startPointerInteraction(e, w, 'resize')}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                title={tr(lang, 'ลากมุมนี้เพื่อปรับขนาด', 'Drag corner to resize')}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
