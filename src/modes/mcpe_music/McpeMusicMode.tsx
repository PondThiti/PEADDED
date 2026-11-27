import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Download,
  FolderOpen,
  ImagePlus,
  Loader2,
  PackageCheck,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react';
import { pickText, tr } from '../../shared/i18n';
import {
  MCPE_MUSIC_CATALOG,
  MCPE_MUSIC_CATEGORIES,
  type McpeMusicCategory,
  type McpeMusicSlotDef,
} from '../../shared/mcpeMusicCatalog';
import type { AppLanguage, McpeMusicState, VanillaMusicTrackOption } from '../../shared/types';
import {
  convertAudioBytesToOgg,
  decodeAudioBytes,
  extractWaveformPeaks,
  formatDuration,
} from '../../renderer/utils/audioConverter';
import { formatBytes } from '../../renderer/utils/format';
import { normalizePackIconFile } from '../../renderer/utils/mediaProcessor';
import { WaveformCanvas } from '../music_editor/WaveformCanvas';
import { MusicDiscIcon } from './MusicDiscIcon';

interface McpeMusicModeProps {
  lang: AppLanguage;
  onStateRefresh: (state: Awaited<ReturnType<typeof window.peadded.getAppState>>) => void;
  onToast: (msg: string) => void;
}

export function McpeMusicMode({ lang, onStateRefresh, onToast }: McpeMusicModeProps) {
  const [musicState, setMusicState] = useState<McpeMusicState | null>(null);
  const [packNameDraft, setPackNameDraft] = useState('');
  const [packDescDraft, setPackDescDraft] = useState('');
  const [savingPackMeta, setSavingPackMeta] = useState(false);
  const [discTextures, setDiscTextures] = useState<Record<string, string>>({});
  const [vanillaTracks, setVanillaTracks] = useState<VanillaMusicTrackOption[]>([]);
  const [selectedVanillaPath, setSelectedVanillaPath] = useState('');
  const [loadingCurrentAudio, setLoadingCurrentAudio] = useState(false);
  const [category, setCategory] = useState<McpeMusicCategory | 'all' | 'replaced'>('all');
  const [search, setSearch] = useState('');
  const [selectedSoundId, setSelectedSoundId] = useState<string>('music.menu');
  const [customIdInput, setCustomIdInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  const [pickedName, setPickedName] = useState('');
  const [pickedSize, setPickedSize] = useState(0);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [duration, setDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [fadeIn, setFadeIn] = useState(0.5);
  const [fadeOut, setFadeOut] = useState(1.0);
  const [quality, setQuality] = useState(4);
  const [normalize, setNormalize] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [previewingSavedId, setPreviewingSavedId] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [busyExport, setBusyExport] = useState(false);
  const [confirmResetAllOpen, setConfirmResetAllOpen] = useState(false);
  const [lastUndoId, setLastUndoId] = useState<string | null>(null);

  const editorAudioRef = useRef<HTMLAudioElement | null>(null);
  const editorUrlRef = useRef<string | null>(null);
  const savedAudioRef = useRef<HTMLAudioElement | null>(null);
  const savedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    void window.peadded.getMcpeMusicState().then((st) => {
      setMusicState(st);
      setPackNameDraft(st.packName || 'PEADDED MCPE Music Studio');
      setPackDescDraft(st.packDescription || '');
    });
    void window.peadded.getDiscTextures().then(setDiscTextures);
    return () => {
      editorAudioRef.current?.pause();
      savedAudioRef.current?.pause();
      if (editorUrlRef.current) URL.revokeObjectURL(editorUrlRef.current);
      if (savedUrlRef.current) URL.revokeObjectURL(savedUrlRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setVanillaTracks([]);
    setSelectedVanillaPath('');
    void window.peadded
      .getMcpeVanillaTracks(selectedSoundId)
      .then((list) => {
        if (cancelled) return;
        setVanillaTracks(list);
        if (list[0]) setSelectedVanillaPath(list[0].soundPath);
      })
      .catch(() => {
        // ignore if vanilla game files aren't installed locally
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSoundId]);

  useEffect(() => {
    if (editorAudioRef.current) {
      editorAudioRef.current.volume = Math.max(0, Math.min(1, volume));
    }
  }, [volume]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      const el = editorAudioRef.current;
      if (!el) return;
      const t = el.currentTime;
      setCurrentTime(t);
      if (trimEnd > trimStart && t >= trimEnd) {
        el.currentTime = trimStart;
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [isPlaying, trimStart, trimEnd]);

  const allSlots = useMemo<McpeMusicSlotDef[]>(() => {
    const customSlots: McpeMusicSlotDef[] = (musicState?.customSoundIds || []).map((id) => ({
      id,
      title: { th: `เสียงกำหนดเอง (${id})`, en: `Custom Sound (${id})` },
      subtitle: { th: `${id} · เสียงที่เพิ่มเอง`, en: `${id} · Custom Sound Event` },
      category: 'custom',
      soundCategory: id.startsWith('record.') ? 'record' : 'music',
    }));
    return [...MCPE_MUSIC_CATALOG, ...customSlots];
  }, [musicState?.customSoundIds]);

  const replacementMap = useMemo(() => {
    const map = new Map<string, McpeMusicState['replacements'][number]>();
    for (const r of musicState?.replacements || []) {
      map.set(r.soundId, r);
    }
    return map;
  }, [musicState?.replacements]);

  const filteredSlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSlots.filter((slot) => {
      if (category === 'replaced' && !replacementMap.has(slot.id)) return false;
      if (category !== 'all' && category !== 'replaced' && slot.category !== category) return false;
      if (!q) return true;
      const replaced = replacementMap.get(slot.id);
      return (
        slot.title.th.toLowerCase().includes(q) ||
        slot.title.en.toLowerCase().includes(q) ||
        slot.id.toLowerCase().includes(q) ||
        slot.subtitle.th.toLowerCase().includes(q) ||
        slot.subtitle.en.toLowerCase().includes(q) ||
        (replaced?.fileName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allSlots, category, search, replacementMap]);

  const selectedSlot = useMemo(
    () => allSlots.find((s) => s.id === selectedSoundId) || allSlots[0],
    [allSlots, selectedSoundId],
  );
  const selectedReplacement = selectedSlot ? replacementMap.get(selectedSlot.id) || null : null;

  const stopSavedPreview = () => {
    savedAudioRef.current?.pause();
    if (savedUrlRef.current) {
      URL.revokeObjectURL(savedUrlRef.current);
      savedUrlRef.current = null;
    }
    setPreviewingSavedId(null);
  };

  const handleUploadPackIcon = async (file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await normalizePackIconFile(file, lang);
      const res = await window.peadded.setMcpeMusicIcon(dataUrl);
      setMusicState(res.musicState);
      onStateRefresh(res.state);
      onToast(tr(lang, 'อัปเดตรูปแพ็กเพลง MCPE แล้ว', 'Updated MCPE Music pack image'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'อัปเดตรูปไม่สำเร็จ', 'Failed to update image'));
    }
  };

  const handleSavePackInfo = async () => {
    const cleanName = packNameDraft.trim();
    if (!cleanName) {
      onToast(tr(lang, 'กรุณาระบุชื่อแพ็กเพลง', 'Please enter a pack name'));
      return;
    }
    setSavingPackMeta(true);
    try {
      const res = await window.peadded.setMcpeMusicPackInfo(cleanName, packDescDraft);
      setMusicState(res.musicState);
      setPackNameDraft(res.musicState.packName);
      setPackDescDraft(res.musicState.packDescription || '');
      onStateRefresh(res.state);
      onToast(
        tr(
          lang,
          `บันทึกชื่อแพ็ก "${res.musicState.packName}" แล้ว`,
          `Updated pack name to "${res.musicState.packName}"`,
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'บันทึกชื่อแพ็กไม่สำเร็จ', 'Failed to rename pack'));
    } finally {
      setSavingPackMeta(false);
    }
  };

  const handleToggleVanillaPreview = async (soundPath: string) => {
    const previewKey = `vanilla:${soundPath}`;
    if (previewingSavedId === previewKey) {
      stopSavedPreview();
      return;
    }
    stopSavedPreview();
    editorAudioRef.current?.pause();
    setIsPlaying(false);

    const bytes = await window.peadded.readMcpeVanillaAudio(soundPath);
    if (!bytes) {
      onToast(tr(lang, 'ไม่พบไฟล์เพลงต้นฉบับในตัวเกม', 'Original game audio file not found'));
      return;
    }
    const copy = new Uint8Array(bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: 'audio/ogg' }));
    savedUrlRef.current = url;
    const audio = new Audio(url);
    audio.onended = () => setPreviewingSavedId(null);
    savedAudioRef.current = audio;
    setPreviewingSavedId(previewKey);
    void audio.play();
  };

  const handleLoadVanillaForEdit = async (track: VanillaMusicTrackOption) => {
    setLoadingCurrentAudio(true);
    try {
      const bytes = await window.peadded.readMcpeVanillaAudio(track.soundPath);
      if (!bytes) {
        onToast(tr(lang, 'ไม่พบไฟล์เพลงต้นฉบับในตัวเกม', 'Original game audio file not found'));
        return;
      }
      stopSavedPreview();
      editorAudioRef.current?.pause();
      setIsPlaying(false);
      if (editorUrlRef.current) URL.revokeObjectURL(editorUrlRef.current);

      const copy = new Uint8Array(bytes);
      const decoded = await decodeAudioBytes(copy);
      const wave = extractWaveformPeaks(decoded, 128);
      const url = URL.createObjectURL(new Blob([copy], { type: 'audio/ogg' }));
      editorUrlRef.current = url;
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.onended = () => setIsPlaying(false);
      editorAudioRef.current = audio;

      setRawBytes(copy);
      setPickedName(track.fileName);
      setPickedSize(copy.byteLength);
      setPeaks(wave);
      setDuration(decoded.duration);
      setTrimStart(0);
      setTrimEnd(decoded.duration);
      setFadeIn(0);
      setFadeOut(0);
      setCurrentTime(0);
      onToast(
        tr(
          lang,
          `โหลดเพลงปัจจุบันของเกม "${track.label}" (${track.fileName}) เข้าสู่ตัวแก้ไขแล้ว`,
          `Loaded current game track "${track.label}" (${track.fileName}) into editor`,
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'โหลดเพลงปัจจุบันไม่สำเร็จ', 'Failed to load current track'));
    } finally {
      setLoadingCurrentAudio(false);
    }
  };

  const handleResetPackIcon = async () => {
    const res = await window.peadded.setMcpeMusicIcon(null);
    setMusicState(res.musicState);
    onStateRefresh(res.state);
    onToast(tr(lang, 'รีเซ็ตรูปแพ็กเพลงเป็นค่าเริ่มต้นแล้ว', 'Reset music pack image to default'));
  };

  const handleToggleSavedPreview = async (soundId: string) => {
    if (previewingSavedId === soundId) {
      stopSavedPreview();
      return;
    }
    stopSavedPreview();
    editorAudioRef.current?.pause();
    setIsPlaying(false);

    const bytes = await window.peadded.readMcpeTrackAudio(soundId);
    if (!bytes) {
      onToast(tr(lang, 'ไม่พบไฟล์เสียงที่บันทึกไว้', 'Saved audio file not found'));
      return;
    }
    const copy = new Uint8Array(bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: 'audio/ogg' }));
    savedUrlRef.current = url;
    const audio = new Audio(url);
    audio.onended = () => setPreviewingSavedId(null);
    savedAudioRef.current = audio;
    setPreviewingSavedId(soundId);
    void audio.play();
  };

  const handleLoadSavedForEdit = async (soundId: string) => {
    const rep = replacementMap.get(soundId);
    if (!rep) return;
    try {
      const bytes = await window.peadded.readMcpeTrackAudio(soundId);
      if (!bytes) {
        onToast(tr(lang, 'ไม่พบไฟล์เสียงที่บันทึกไว้', 'Saved audio file not found'));
        return;
      }
      stopSavedPreview();
      editorAudioRef.current?.pause();
      setIsPlaying(false);
      if (editorUrlRef.current) URL.revokeObjectURL(editorUrlRef.current);

      const copy = new Uint8Array(bytes);
      const decoded = await decodeAudioBytes(copy);
      const wave = extractWaveformPeaks(decoded, 128);
      const url = URL.createObjectURL(new Blob([copy], { type: 'audio/ogg' }));
      editorUrlRef.current = url;
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, rep.volume));
      audio.onended = () => setIsPlaying(false);
      editorAudioRef.current = audio;

      setSelectedSoundId(soundId);
      setRawBytes(copy);
      setPickedName(rep.fileName);
      setPickedSize(copy.byteLength);
      setPeaks(wave);
      setDuration(decoded.duration);
      setTrimStart(0);
      setTrimEnd(decoded.duration);
      setVolume(rep.volume);
      setFadeIn(0);
      setFadeOut(0);
      setCurrentTime(0);
      onToast(tr(lang, `โหลด "${rep.fileName}" เข้าสู่ตัวแก้ไขแล้ว`, `Loaded "${rep.fileName}" into editor`));
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'โหลดเสียงไม่สำเร็จ', 'Failed to load track'));
    }
  };

  const handlePickAudio = async () => {
    try {
      const picked = await window.peadded.pickAudioFile();
      if (!picked) return;

      stopSavedPreview();
      editorAudioRef.current?.pause();
      setIsPlaying(false);
      if (editorUrlRef.current) URL.revokeObjectURL(editorUrlRef.current);

      const bytes = new Uint8Array(picked.bytes);
      const decoded = await decodeAudioBytes(bytes);
      const wave = extractWaveformPeaks(decoded, 128);

      const url = URL.createObjectURL(new Blob([bytes]));
      editorUrlRef.current = url;
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.onended = () => setIsPlaying(false);
      editorAudioRef.current = audio;

      setRawBytes(bytes);
      setPickedName(picked.name);
      setPickedSize(picked.size);
      setPeaks(wave);
      setDuration(decoded.duration);
      setTrimStart(0);
      setTrimEnd(decoded.duration);
      setCurrentTime(0);
    } catch (err) {
      onToast(
        err instanceof Error
          ? tr(lang, `อ่านไฟล์เสียงไม่ได้: ${err.message}`, `Failed to decode audio: ${err.message}`)
          : tr(lang, 'อ่านไฟล์เสียงไม่ได้', 'Failed to decode audio'),
      );
    }
  };

  const toggleEditorPlay = () => {
    const el = editorAudioRef.current;
    if (!el || duration <= 0) return;
    stopSavedPreview();
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      if (el.currentTime < trimStart || el.currentTime >= trimEnd) {
        el.currentTime = trimStart;
      }
      void el.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (sec: number) => {
    const el = editorAudioRef.current;
    const clamped = Math.max(0, Math.min(duration, sec));
    setCurrentTime(clamped);
    if (el) el.currentTime = clamped;
  };

  const handleSaveTrack = async () => {
    if (!selectedSlot || !rawBytes) return;
    setConverting(true);
    setProgressPct(5);
    setProgressText(tr(lang, 'เริ่มแปลงไฟล์...', 'Preparing audio...'));
    try {
      const converted = await convertAudioBytesToOgg(
        rawBytes,
        {
          channels: 2,
          quality,
          trimStartSec: trimStart,
          trimEndSec: trimEnd,
          volume,
          fadeInSec: fadeIn,
          fadeOutSec: fadeOut,
          normalize,
          lang,
        },
        (pct, stage) => {
          setProgressPct(pct);
          setProgressText(stage);
        },
      );

      const slotTitle = pickText(lang, selectedSlot.title);
      const res = await window.peadded.saveMcpeMusicTrack({
        soundId: selectedSlot.id,
        title: slotTitle,
        soundCategory: selectedSlot.soundCategory,
        fileName: pickedName,
        oggBytes: converted.oggBytes,
        durationSec: converted.durationSec,
        trimStartSec: trimStart,
        trimEndSec: trimEnd,
        volume,
      });

      setMusicState(res.musicState);
      onStateRefresh(res.state);
      setLastUndoId(null);
      onToast(tr(lang, `แทนที่ "${slotTitle}" แล้ว`, `Replaced "${slotTitle}"`));
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'แทนที่เพลงไม่สำเร็จ', 'Failed to save track'));
    } finally {
      setConverting(false);
    }
  };

  const handleResetTrack = async (soundId: string, label: string) => {
    if (previewingSavedId === soundId) stopSavedPreview();
    const res = await window.peadded.resetMcpeMusicTrack(soundId);
    setMusicState(res.musicState);
    onStateRefresh(res.state);
    onToast(
      tr(
        lang,
        `รีเซ็ต "${label}" กลับเป็นเพลงเดิมของเกมแล้ว`,
        `Reset "${label}" to default game music`,
      ),
    );
  };

  const handleConfirmResetAll = async () => {
    setConfirmResetAllOpen(false);
    stopSavedPreview();
    const res = await window.peadded.resetAllMcpeMusic();
    setMusicState(res.musicState);
    onStateRefresh(res.state);
    setLastUndoId(res.undoId);
    onToast(
      tr(
        lang,
        'รีเซ็ตเพลงทั้งหมดกลับเป็นค่าเดิมแล้ว (กด Undo เพื่อกู้คืนได้)',
        'All replaced tracks reset to default (click Undo Reset to restore)',
      ),
    );
  };

  const handleUndoResetAll = async () => {
    if (!lastUndoId) return;
    const res = await window.peadded.undoResetMcpeMusic(lastUndoId);
    setMusicState(res.musicState);
    onStateRefresh(res.state);
    setLastUndoId(null);
    onToast(
      tr(
        lang,
        `กู้คืนเพลงที่รีเซ็ตแล้ว ${res.restoredCount} เพลง`,
        `Restored ${res.restoredCount} reset tracks`,
      ),
    );
  };

  const handleExportOrInstall = async (format: 'mcpack' | 'install_minecraft') => {
    setBusyExport(true);
    try {
      const res = await window.peadded.exportMcpeMusicPack(format);
      setMusicState(res.musicState);
      onStateRefresh(res.state);
      onToast(
        format === 'install_minecraft'
          ? tr(
              lang,
              `ติดตั้งแพ็กเพลงลง Minecraft แล้ว (${res.trackCount} เพลง)`,
              `Installed MCPE music pack to Minecraft (${res.trackCount} tracks)`,
            )
          : tr(
              lang,
              `ส่งออกไฟล์ .mcpack สำเร็จ (${res.trackCount} เพลง)`,
              `Exported .mcpack (${res.trackCount} tracks)`,
            ),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : tr(lang, 'ดำเนินการไม่สำเร็จ', 'Operation failed');
      if (!msg.includes('ยกเลิก') && !msg.toLowerCase().includes('cancel')) onToast(msg);
    } finally {
      setBusyExport(false);
    }
  };

  const handleUninstallFromMinecraft = async () => {
    const res = await window.peadded.uninstallMcpeMusicPack();
    setMusicState(res.musicState);
    onStateRefresh(res.state);
    onToast(
      res.removed
        ? tr(lang, 'ลบแพ็กเพลงออกจาก Minecraft แล้ว (กลับเป็นเพลงเดิมของเกม)', 'Removed music pack from Minecraft')
        : tr(lang, 'ไม่พบแพ็กเพลงในเกม', 'Music pack not found in Minecraft'),
    );
  };

  const handleAddCustomSoundId = async () => {
    const clean = customIdInput.trim();
    if (!clean) return;
    const next = await window.peadded.addCustomMcpeSoundId(clean);
    setMusicState(next);
    setSelectedSoundId(clean);
    setCustomIdInput('');
    setShowCustomInput(false);
    onToast(tr(lang, `เพิ่ม Sound ID "${clean}" แล้ว`, `Added Sound ID "${clean}"`));
  };

  const replacedCount = musicState?.replacements.length || 0;
  const packMetaDirty =
    Boolean(musicState) &&
    (packNameDraft.trim() !== (musicState?.packName || '').trim() ||
      packDescDraft.trim() !== (musicState?.packDescription || '').trim());
  const activeVanillaTrack =
    vanillaTracks.find((t) => t.soundPath === selectedVanillaPath) || vanillaTracks[0] || null;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="pack-thumb pack-thumb-lg">
            {musicState?.iconDataUrl ? (
              <img src={musicState.iconDataUrl} alt={musicState.packName} />
            ) : (
              <div className="pack-thumb-fallback">
                <Disc3 size={22} strokeWidth={1.75} />
              </div>
            )}
          </div>
          <div>
            <h1 className="page-title">{tr(lang, 'สตูดิโอเพลง MCPE', 'MCPE Music Studio')}</h1>
            <p className="page-sub">
              {tr(
                lang,
                'แทนที่เพลงไหนในเกม Minecraft Bedrock ก็ได้ พร้อมตั้งรูปหน้าปกแพ็กและปุ่ม Reset กันพลาด',
                'Replace any Minecraft Bedrock soundtrack or disc, set a custom pack image, and Reset safely anytime.',
              )}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="btn btn-sm" style={{ height: 36 }} title={tr(lang, 'เปลี่ยนรูปโปรเจกต์เพลง', 'Set Music Pack Image')}>
            <ImagePlus size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'รูปโปรเจกต์', 'Pack Image')}</span>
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
          {musicState?.hasCustomIcon && (
            <button
              type="button"
              className="btn"
              onClick={() => void handleResetPackIcon()}
              title={tr(lang, 'รีเซ็ตรูปหน้าปกเป็นค่าเริ่มต้น', 'Reset pack image to default')}
            >
              <RotateCcw size={14} strokeWidth={1.75} />
              <span>{tr(lang, 'รีเซ็ตรูป', 'Reset Icon')}</span>
            </button>
          )}
          {lastUndoId && (
            <button type="button" className="btn" onClick={() => void handleUndoResetAll()}>
              <Undo2 size={15} strokeWidth={1.75} />
              <span>{tr(lang, 'ย้อนกลับ Reset', 'Undo Reset')}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-danger"
            disabled={replacedCount === 0}
            onClick={() => setConfirmResetAllOpen(true)}
            title={tr(lang, 'รีเซ็ตเพลงที่แทนที่ทั้งหมดกลับเป็นเพลงเดิมของเกม', 'Reset all replaced tracks to default')}
          >
            <RotateCcw size={15} strokeWidth={1.75} />
            <span>{tr(lang, `Reset ทั้งหมด (${replacedCount})`, `Reset All (${replacedCount})`)}</span>
          </button>
          {musicState?.isInstalledInMinecraft && (
            <button
              type="button"
              className="btn"
              onClick={() => void handleUninstallFromMinecraft()}
              title={tr(lang, 'ถอดแพ็กเพลงออกจาก Minecraft กลับไปใช้เพลงเดิม', 'Uninstall pack from Minecraft')}
            >
              <Trash2 size={15} strokeWidth={1.75} />
              <span>{tr(lang, 'ล้างออกจากเกม', 'Uninstall')}</span>
            </button>
          )}
          <button
            type="button"
            className="btn"
            disabled={busyExport || replacedCount === 0}
            onClick={() => void handleExportOrInstall('mcpack')}
          >
            <Download size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'ส่งออก .mcpack', 'Export .mcpack')}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busyExport || replacedCount === 0}
            onClick={() => void handleExportOrInstall('install_minecraft')}
          >
            <PackageCheck size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'ติดตั้งลงเกม', 'Install to Game')}</span>
          </button>
        </div>
      </div>

      <div className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* Editable Pack Name & Description */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(180px, 1fr) minmax(200px, 1.3fr) auto',
            gap: 8,
            alignItems: 'end',
            paddingBottom: 10,
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="field">
            <label className="field-label" style={{ fontSize: 11.5 }}>
              {tr(lang, 'ชื่อแพ็กเพลง (Pack Name)', 'Music Pack Name')}
            </label>
            <input
              className="input"
              style={{ height: 32, fontSize: 12.5 }}
              value={packNameDraft}
              onChange={(e) => setPackNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSavePackInfo();
              }}
              placeholder="PEADDED MCPE Music Studio"
            />
          </div>
          <div className="field">
            <label className="field-label" style={{ fontSize: 11.5 }}>
              {tr(lang, 'คำอธิบายแพ็ก (ไม่บังคับ)', 'Pack Description (Optional)')}
            </label>
            <input
              className="input"
              style={{ height: 32, fontSize: 12.5 }}
              value={packDescDraft}
              onChange={(e) => setPackDescDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSavePackInfo();
              }}
              placeholder={tr(lang, 'แพ็กแทนที่เพลงในเกม Minecraft Bedrock', 'Custom Minecraft Bedrock music pack')}
            />
          </div>
          <button
            type="button"
            className={`btn btn-sm ${packMetaDirty ? 'btn-primary' : ''}`}
            style={{ height: 32 }}
            disabled={savingPackMeta || !packNameDraft.trim()}
            onClick={() => void handleSavePackInfo()}
          >
            {savingPackMeta ? (
              <Loader2 size={13} strokeWidth={1.75} className="spin" />
            ) : (
              <Save size={13} strokeWidth={1.75} />
            )}
            <span>{tr(lang, 'บันทึกชื่อแพ็ก', 'Save Name')}</span>
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {MCPE_MUSIC_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`btn btn-sm ${category === cat.id ? 'btn-primary' : ''}`}
                onClick={() => setCategory(cat.id)}
              >
                <span>{pickText(lang, cat.label)}</span>
                {cat.id === 'replaced' && <span>({replacedCount})</span>}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div className="search-box" style={{ width: 220, height: 32 }}>
              <Search size={14} strokeWidth={1.75} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr(lang, 'ค้นหาเพลง หรือ Sound ID...', 'Search track or Sound ID...')}
              />
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowCustomInput((v) => !v)}
            >
              <Plus size={13} strokeWidth={1.75} />
              <span>{tr(lang, 'เพิ่ม Sound ID เอง', 'Add Sound ID')}</span>
            </button>
          </div>
        </div>

        {showCustomInput && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              className="input"
              value={customIdInput}
              onChange={(e) => setCustomIdInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleAddCustomSoundId();
              }}
              placeholder={tr(
                lang,
                'เช่น music.game.trial_chambers หรือ record.custom',
                'e.g. music.game.trial_chambers or record.custom',
              )}
              style={{ maxWidth: 380 }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void handleAddCustomSoundId()}
            >
              {tr(lang, 'เพิ่ม', 'Add')}
            </button>
          </div>
        )}

        {musicState?.isInstalledInMinecraft && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--status-success)' }}>
            <CheckCircle2 size={14} strokeWidth={1.75} />
            <span>
              {tr(
                lang,
                `ติดตั้งแพ็กเพลงไว้ใน Minecraft แล้ว (${musicState.installedPath}) — เปิดใช้ในเกมที่ Settings → Global Resources`,
                `Installed in Minecraft (${musicState.installedPath}) — activate under Settings → Global Resources.`,
              )}
            </span>
          </div>
        )}
      </div>

      <div className="mcpe-music-split">
        <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>
              {tr(
                lang,
                `รายการเพลงในเกม (${filteredSlots.length})`,
                `In-Game Soundtracks (${filteredSlots.length})`,
              )}
            </span>
            <span className="tag tag-accent">
              {tr(lang, `แทนที่แล้ว ${replacedCount} เพลง`, `${replacedCount} replaced`)}
            </span>
          </div>

          <div className="mcpe-track-list">
            {filteredSlots.map((slot) => {
              const replaced = replacementMap.get(slot.id);
              const isSelected = selectedSlot?.id === slot.id;
              const isPlayingThis = previewingSavedId === slot.id;
              const slotTitle = pickText(lang, slot.title);
              const slotSub = pickText(lang, slot.subtitle);

              return (
                <div
                  key={slot.id}
                  className={`mcpe-track-row ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedSoundId(slot.id)}
                >
                  {slot.soundCategory === 'record' && (
                    <MusicDiscIcon
                      soundId={slot.id}
                      textureUrl={discTextures[slot.id]}
                      size={30}
                    />
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{slotTitle}</span>
                      {replaced ? (
                        <span className="tag tag-success">{tr(lang, 'แทนที่แล้ว', 'Replaced')}</span>
                      ) : (
                        <span className="tag tag-neutral">{tr(lang, 'เดิมของเกม', 'Vanilla')}</span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                        fontFamily: 'var(--font-mono)',
                        marginTop: 2,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {replaced
                        ? `${slot.id} → ${replaced.fileName} (${formatDuration(replaced.durationSec)})`
                        : slotSub}
                    </div>
                  </div>

                  {replaced && (
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 28, height: 28 }}
                        title={
                          isPlayingThis
                            ? tr(lang, 'หยุดฟัง', 'Stop preview')
                            : tr(lang, 'ฟังเพลงที่แทนที่', 'Play replaced audio')
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleSavedPreview(slot.id);
                        }}
                      >
                        {isPlayingThis ? (
                          <Pause size={13} strokeWidth={1.75} />
                        ) : (
                          <Play size={13} strokeWidth={1.75} />
                        )}
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 28, height: 28 }}
                        title={tr(lang, 'แก้ไขเพลงที่บันทึกไว้', 'Edit saved track')}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleLoadSavedForEdit(slot.id);
                        }}
                      >
                        <Pencil size={12} strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 28, padding: '0 8px' }}
                        title={tr(lang, 'รีเซ็ตเพลงนี้กลับเป็นเพลงเดิมของเกม', 'Reset track to default')}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleResetTrack(slot.id, slotTitle);
                        }}
                      >
                        <RotateCcw size={12} strokeWidth={1.75} />
                        <span>Reset</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredSlots.length === 0 && (
              <div className="empty-state" style={{ marginTop: 12 }}>
                <Disc3 size={20} strokeWidth={1.75} />
                <div style={{ fontSize: 13 }}>
                  {tr(lang, 'ไม่พบเพลงในหมวดหรือคำค้นนี้', 'No tracks match your filter')}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {selectedSlot && (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                  paddingBottom: 12,
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {selectedSlot.soundCategory === 'record' && (
                    <MusicDiscIcon
                      soundId={selectedSlot.id}
                      textureUrl={discTextures[selectedSlot.id]}
                      size={46}
                    />
                  )}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: 16, fontWeight: 700 }}>{pickText(lang, selectedSlot.title)}</h2>
                      <span className="tag tag-neutral" style={{ fontFamily: 'var(--font-mono)' }}>
                        {selectedSlot.id}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                      {selectedReplacement
                        ? tr(
                            lang,
                            `แทนที่อยู่ด้วย: ${selectedReplacement.fileName} (${formatDuration(selectedReplacement.durationSec)}, ความดัง ${Math.round(selectedReplacement.volume * 100)}%)`,
                            `Replaced with: ${selectedReplacement.fileName} (${formatDuration(selectedReplacement.durationSec)}, Vol ${Math.round(selectedReplacement.volume * 100)}%)`,
                          )
                        : tr(lang, 'สถานะปัจจุบัน: ใช้เพลงเดิมของเกม', 'Status: Using original game music (Vanilla)')}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {selectedReplacement ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void handleLoadSavedForEdit(selectedSlot.id)}
                      >
                        <Pencil size={13} strokeWidth={1.75} />
                        <span>{tr(lang, 'แก้ไขเพลงปัจจุบัน', 'Edit Current Track')}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          void handleResetTrack(selectedSlot.id, pickText(lang, selectedSlot.title))
                        }
                      >
                        <RotateCcw size={13} strokeWidth={1.75} />
                        <span>{tr(lang, 'Reset เพลงนี้', 'Reset Track')}</span>
                      </button>
                    </>
                  ) : (
                    activeVanillaTrack && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => void handleToggleVanillaPreview(activeVanillaTrack.soundPath)}
                        >
                          {previewingSavedId === `vanilla:${activeVanillaTrack.soundPath}` ? (
                            <Pause size={13} strokeWidth={1.75} />
                          ) : (
                            <Play size={13} strokeWidth={1.75} />
                          )}
                          <span>{tr(lang, 'ฟังเพลงเดิม', 'Listen Vanilla')}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={loadingCurrentAudio}
                          onClick={() => void handleLoadVanillaForEdit(activeVanillaTrack)}
                        >
                          {loadingCurrentAudio ? (
                            <Loader2 size={13} strokeWidth={1.75} className="spin" />
                          ) : (
                            <Pencil size={13} strokeWidth={1.75} />
                          )}
                          <span>{tr(lang, 'แก้ไขเพลงปัจจุบัน (จากเกม)', 'Edit Current (Vanilla)')}</span>
                        </button>
                      </>
                    )
                  )}
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void handlePickAudio()}>
                    <FolderOpen size={14} strokeWidth={1.75} />
                    <span>{tr(lang, 'เลือกไฟล์เพลงใหม่ (.mp3/.ogg/.wav)', 'Pick New Audio')}</span>
                  </button>
                </div>
              </div>

              {vanillaTracks.length > 1 && !selectedReplacement && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {tr(
                      lang,
                      `เพลงปัจจุบันในเกม (${vanillaTracks.length} เพลง):`,
                      `Current In-Game Tracks (${vanillaTracks.length}):`,
                    )}
                  </span>
                  <select
                    className="select"
                    style={{ height: 30, fontSize: 12, flex: 1, minWidth: 180 }}
                    value={selectedVanillaPath}
                    onChange={(e) => setSelectedVanillaPath(e.target.value)}
                  >
                    {vanillaTracks.map((vt) => (
                      <option key={vt.soundPath} value={vt.soundPath}>
                        {vt.label} ({vt.fileName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {rawBytes ? (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 220 }}>
                      <button type="button" className="btn btn-primary" onClick={toggleEditorPlay}>
                        {isPlaying ? (
                          <Pause size={15} strokeWidth={1.75} />
                        ) : (
                          <Play size={15} strokeWidth={1.75} />
                        )}
                        <span>
                          {isPlaying
                            ? tr(lang, 'หยุดชั่วคราว', 'Pause')
                            : tr(lang, 'เล่นตัวอย่าง', 'Play')}
                        </span>
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <input
                          className="input"
                          style={{ height: 30, fontSize: 13, fontWeight: 600, maxWidth: 300 }}
                          value={pickedName}
                          onChange={(e) => setPickedName(e.target.value)}
                          placeholder={tr(lang, 'ชื่อไฟล์เพลง', 'Track filename')}
                        />
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {formatBytes(pickedSize)} · {tr(lang, 'ช่วงที่เลือก', 'Range')}{' '}
                          {formatDuration(trimStart)} – {formatDuration(trimEnd)} (
                          {formatDuration(Math.max(0, trimEnd - trimStart))})
                        </div>
                      </div>
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                      {formatDuration(currentTime)} / {formatDuration(duration)}
                    </div>
                  </div>

                  <div className="waveform-box">
                    <WaveformCanvas
                      peaks={peaks}
                      duration={duration}
                      currentTime={currentTime}
                      trimStart={trimStart}
                      trimEnd={trimEnd}
                      onSeek={handleSeek}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
                    <div className="field">
                      <label className="field-label">
                        <span>{tr(lang, 'จุดเริ่ม', 'Trim Start')}</span>
                        <span style={{ fontFamily: 'var(--font-mono)' }}>{formatDuration(trimStart)}</span>
                      </label>
                      <input
                        type="range"
                        className="range-input"
                        min={0}
                        max={Math.max(0.1, trimEnd - 0.5)}
                        step={0.1}
                        value={trimStart}
                        onChange={(e) => setTrimStart(Number(e.target.value))}
                      />
                    </div>

                    <div className="field">
                      <label className="field-label">
                        <span>{tr(lang, 'จุดจบ', 'Trim End')}</span>
                        <span style={{ fontFamily: 'var(--font-mono)' }}>{formatDuration(trimEnd)}</span>
                      </label>
                      <input
                        type="range"
                        className="range-input"
                        min={Math.min(duration, trimStart + 0.5)}
                        max={duration}
                        step={0.1}
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(Number(e.target.value))}
                      />
                    </div>

                    <div className="field">
                      <label className="field-label">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Volume2 size={14} strokeWidth={1.75} />
                          {tr(lang, 'ความดัง', 'Volume')}
                        </span>
                        <span>{Math.round(volume * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        className="range-input"
                        min={0.1}
                        max={1.25}
                        step={0.05}
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                      />
                    </div>

                    <div className="field">
                      <label className="field-label">
                        {tr(lang, 'คุณภาพ .ogg (ขนาดไฟล์)', '.ogg Quality (File Size)')}
                      </label>
                      <select
                        className="select"
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                      >
                        <option value={2}>
                          {tr(lang, 'ประหยัดพื้นที่ (Q2 ~96kbps)', 'Compact (Q2 ~96kbps)')}
                        </option>
                        <option value={4}>
                          {tr(lang, 'สมดุล แนะนำ (Q4 ~128kbps)', 'Balanced — Recommended (Q4 ~128kbps)')}
                        </option>
                        <option value={6}>
                          {tr(lang, 'คมชัดสูง (Q6 ~192kbps)', 'High Quality (Q6 ~192kbps)')}
                        </option>
                      </select>
                    </div>

                    <div className="field">
                      <label className="field-label">
                        <span>{tr(lang, 'ค่อยๆ ดัง', 'Fade In')}</span>
                        <span>{fadeIn.toFixed(1)}s</span>
                      </label>
                      <input
                        type="range"
                        className="range-input"
                        min={0}
                        max={4}
                        step={0.5}
                        value={fadeIn}
                        onChange={(e) => setFadeIn(Number(e.target.value))}
                      />
                    </div>

                    <div className="field">
                      <label className="field-label">
                        <span>{tr(lang, 'ค่อยๆ เบา', 'Fade Out')}</span>
                        <span>{fadeOut.toFixed(1)}s</span>
                      </label>
                      <input
                        type="range"
                        className="range-input"
                        min={0}
                        max={4}
                        step={0.5}
                        value={fadeOut}
                        onChange={(e) => setFadeOut(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                      paddingTop: 10,
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={normalize}
                        onChange={(e) => setNormalize(e.target.checked)}
                      />
                      <span>{tr(lang, 'ปรับระดับเสียงอัตโนมัติ', 'Auto Normalize Volume')}</span>
                    </label>

                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={converting}
                      onClick={() => void handleSaveTrack()}
                    >
                      {converting ? (
                        <>
                          <Loader2 size={15} strokeWidth={1.75} className="spin" />
                          <span>
                            {progressText} ({progressPct}%)
                          </span>
                        </>
                      ) : (
                        <span>
                          {tr(
                            lang,
                            `แทนที่เพลง "${selectedSlot.id}" (.ogg)`,
                            `Replace "${selectedSlot.id}" (.ogg)`,
                          )}
                        </span>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="empty-state" style={{ marginTop: 12 }}>
                  <Disc3 size={24} strokeWidth={1.75} />
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {tr(
                      lang,
                      `เลือกไฟล์เพลงเพื่อแทนที่ ${pickText(lang, selectedSlot.title)}`,
                      `Choose an audio file to replace ${pickText(lang, selectedSlot.title)}`,
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, maxWidth: 420 }}>
                    {tr(
                      lang,
                      'รองรับ .mp3, .ogg และ .wav ตัดช่วง ปรับความดัง แปลงเป็น Ogg Vorbis 44.1kHz อัตโนมัติ และกด Reset กลับเป็นเพลงเดิมของเกมได้ทุกเมื่อ',
                      'Supports .mp3, .ogg, and .wav. Trim, adjust gain, auto-encode to 44.1kHz Ogg Vorbis, and Reset back to Vanilla anytime.',
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
                    {selectedReplacement ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void handleLoadSavedForEdit(selectedSlot.id)}
                      >
                        <Pencil size={15} strokeWidth={1.75} />
                        <span>{tr(lang, 'แก้ไขเพลงปัจจุบัน', 'Edit Current Track')}</span>
                      </button>
                    ) : (
                      activeVanillaTrack && (
                        <button
                          type="button"
                          className="btn"
                          disabled={loadingCurrentAudio}
                          onClick={() => void handleLoadVanillaForEdit(activeVanillaTrack)}
                        >
                          {loadingCurrentAudio ? (
                            <Loader2 size={15} strokeWidth={1.75} className="spin" />
                          ) : (
                            <Pencil size={15} strokeWidth={1.75} />
                          )}
                          <span>
                            {tr(
                              lang,
                              `แก้ไขเพลงปัจจุบัน (${activeVanillaTrack.label})`,
                              `Edit Current (${activeVanillaTrack.label})`,
                            )}
                          </span>
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => void handlePickAudio()}
                    >
                      <FolderOpen size={15} strokeWidth={1.75} />
                      <span>{tr(lang, 'เลือกไฟล์เพลงใหม่', 'Pick New Audio File')}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {confirmResetAllOpen && (
        <div className="modal-backdrop" onClick={() => setConfirmResetAllOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>
              {tr(
                lang,
                `ยืนยันการ Reset เพลงทั้งหมด (${replacedCount} เพลง)`,
                `Confirm Reset All Tracks (${replacedCount})`,
              )}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {tr(
                lang,
                'รายการเพลงที่คุณแทนที่ทั้งหมดจะถูกล้างกลับไปใช้เพลงเดิมของ Minecraft (หากกดพลาดสามารถกดปุ่ม Undo ด้านบนเพื่อกู้คืนได้ทันที)',
                'All replaced tracks will be cleared back to default Minecraft audio. If clicked by mistake, use Undo Reset to restore them immediately.',
              )}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmResetAllOpen(false)}
              >
                {tr(lang, 'ยกเลิก', 'Cancel')}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void handleConfirmResetAll()}
              >
                {tr(lang, 'ยืนยัน Reset ทั้งหมด', 'Confirm Reset All')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
