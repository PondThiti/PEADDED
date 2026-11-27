import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  FolderOpen,
  ImagePlus,
  Layers,
  Loader2,
  Music,
  Pause,
  Pencil,
  Play,
  Repeat,
  SkipForward,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { pickText, tr } from '../../shared/i18n';
import type { AppLanguage, ModeId, MusicSlotId, MusicTrackMeta, ProjectRecord } from '../../shared/types';
import {
  convertAudioBytesToOgg,
  decodeAudioBytes,
  extractWaveformPeaks,
  formatDuration,
} from '../../renderer/utils/audioConverter';
import { formatBytes } from '../../renderer/utils/format';
import { normalizePackIconFile } from '../../renderer/utils/mediaProcessor';
import { WaveformCanvas } from './WaveformCanvas';

interface MusicEditorModeProps {
  lang: AppLanguage;
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  onSelectProject: (project: ProjectRecord) => void;
  onStateRefresh: (state: Awaited<ReturnType<typeof window.peadded.getAppState>>) => void;
  onNavigate: (mode: ModeId) => void;
  onToast: (msg: string) => void;
}

const SLOTS: Array<{
  id: MusicSlotId;
  label: { th: string; en: string };
  hint: { th: string; en: string };
}> = [
  {
    id: 'custom.music.0',
    label: { th: 'ช่องเพลง GrangGlamTud 0 (custom.music.0)', en: 'GrangGlamTud Slot 0 (custom.music.0)' },
    hint: { th: 'เพลงหลักของเครื่องเล่น GrangGlamTud', en: 'Primary track in GrangGlamTud player' },
  },
  {
    id: 'custom.music.1',
    label: { th: 'ช่องเพลง GrangGlamTud 1 (custom.music.1)', en: 'GrangGlamTud Slot 1 (custom.music.1)' },
    hint: { th: 'เพลงที่ 2 ในเครื่องเล่น GrangGlamTud', en: 'Second track in GrangGlamTud player' },
  },
  {
    id: 'custom.music.2',
    label: { th: 'ช่องเพลง GrangGlamTud 2 (custom.music.2)', en: 'GrangGlamTud Slot 2 (custom.music.2)' },
    hint: { th: 'เพลงที่ 3 ในเครื่องเล่น GrangGlamTud', en: 'Third track in GrangGlamTud player' },
  },
  {
    id: 'custom.music.3',
    label: { th: 'ช่องเพลง GrangGlamTud 3 (custom.music.3)', en: 'GrangGlamTud Slot 3 (custom.music.3)' },
    hint: { th: 'เพลงที่ 4 ในเครื่องเล่น GrangGlamTud', en: 'Fourth track in GrangGlamTud player' },
  },
  {
    id: 'music.menu',
    label: { th: 'เพลงหน้าเมนูหลัก (music.menu)', en: 'Main Menu Music (music.menu)' },
    hint: { th: 'เพลงพื้นหลังหน้าแรกของเกม', en: 'Background music on Start Screen' },
  },
  {
    id: 'music.game',
    label: { th: 'เพลงระหว่างเล่น (music.game)', en: 'In-Game Music (music.game)' },
    hint: { th: 'เพลงพื้นหลังระหว่างเล่นเกม', en: 'Background music during gameplay' },
  },
];

const ALL_SLOT_IDS: MusicSlotId[] = SLOTS.map((s) => s.id);
const STUDIO_SLOT_IDS: MusicSlotId[] = [
  'custom.music.0',
  'custom.music.1',
  'custom.music.2',
  'custom.music.3',
];
const GAME_SLOT_IDS: MusicSlotId[] = ['music.menu', 'music.game'];

export function MusicEditorMode({
  lang,
  projects,
  activeProject,
  onSelectProject,
  onStateRefresh,
  onNavigate,
  onToast,
}: MusicEditorModeProps) {
  const [choice, setChoice] = useState<'ask' | 'replace' | 'keep'>('ask');
  const [selectedSlots, setSelectedSlots] = useState<MusicSlotId[]>(['custom.music.0']);
  const [pickedName, setPickedName] = useState<string>('');
  const [pickedSize, setPickedSize] = useState<number>(0);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [duration, setDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [loop, setLoop] = useState(true);
  const [volume, setVolume] = useState(0.85);
  const [fadeIn, setFadeIn] = useState(0.5);
  const [fadeOut, setFadeOut] = useState(1.0);
  const [normalize, setNormalize] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [converting, setConverting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [editingSlot, setEditingSlot] = useState<MusicSlotId | null>(null);
  const [loadingTrackSlot, setLoadingTrackSlot] = useState<MusicSlotId | null>(null);
  const [previewingSavedSlot, setPreviewingSavedSlot] = useState<MusicSlotId | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const savedAudioRef = useRef<HTMLAudioElement | null>(null);
  const savedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeProject) {
      setChoice('ask');
      return;
    }
    if (activeProject.musicChoice === 'replace') setChoice('replace');
    else if (activeProject.musicChoice === 'keep') setChoice('keep');
    else setChoice('ask');
  }, [activeProject?.id, activeProject?.musicChoice]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      savedAudioRef.current?.pause();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (savedUrlRef.current) URL.revokeObjectURL(savedUrlRef.current);
    };
  }, []);

  const stopSavedPreview = () => {
    savedAudioRef.current?.pause();
    if (savedUrlRef.current) {
      URL.revokeObjectURL(savedUrlRef.current);
      savedUrlRef.current = null;
    }
    setPreviewingSavedSlot(null);
  };

  const loadAudioBytesIntoEditor = async (
    bytes: Uint8Array,
    name: string,
    opts?: { volume?: number; loop?: boolean; slot?: MusicSlotId; editingFromSlot?: MusicSlotId | null },
  ) => {
    stopSavedPreview();
    audioRef.current?.pause();
    setIsPlaying(false);
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);

    const decoded = await decodeAudioBytes(bytes);
    const wave = extractWaveformPeaks(decoded, 128);
    const nextVol = opts?.volume ?? volume;

    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)]));
    objectUrlRef.current = url;
    const audio = new Audio(url);
    audio.volume = Math.max(0, Math.min(1, nextVol));
    audio.onended = () => setIsPlaying(false);
    audioRef.current = audio;

    setRawBytes(bytes);
    setPickedName(name);
    setPickedSize(bytes.byteLength);
    setPeaks(wave);
    setDuration(decoded.duration);
    setTrimStart(0);
    setTrimEnd(decoded.duration);
    setCurrentTime(0);
    if (opts?.volume !== undefined) setVolume(opts.volume);
    if (opts?.loop !== undefined) setLoop(opts.loop);
    if (opts?.slot !== undefined) setSelectedSlots([opts.slot]);
    if (opts?.editingFromSlot !== undefined) setEditingSlot(opts.editingFromSlot);
  };

  const handleEditSavedTrack = async (track: MusicTrackMeta) => {
    if (!activeProject) return;
    setLoadingTrackSlot(track.slot);
    try {
      const audioBytes = await window.peadded.readProjectMusicAudio(activeProject.id, track.slot);
      if (!audioBytes) {
        onToast(tr(lang, 'ไม่พบไฟล์เสียงที่บันทึกไว้ในโปรเจกต์', 'Saved audio file not found in project'));
        return;
      }
      const copy = new Uint8Array(audioBytes);
      setFadeIn(0);
      setFadeOut(0);
      setNormalize(false);
      await loadAudioBytesIntoEditor(copy, track.fileName, {
        volume: track.volume,
        loop: track.loop,
        slot: track.slot,
        editingFromSlot: track.slot,
      });
      onToast(
        tr(
          lang,
          `โหลดเพลง "${track.fileName}" (${track.slot}) เข้าสู่ตัวแก้ไขแล้ว`,
          `Loaded "${track.fileName}" (${track.slot}) into editor`,
        ),
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? tr(lang, `เปิดแก้ไขเพลงไม่ได้: ${err.message}`, `Failed to load track: ${err.message}`)
          : tr(lang, 'เปิดแก้ไขเพลงไม่ได้', 'Failed to load track'),
      );
    } finally {
      setLoadingTrackSlot(null);
    }
  };

  const handleToggleSavedPreview = async (trackSlot: MusicSlotId) => {
    if (!activeProject) return;
    if (previewingSavedSlot === trackSlot) {
      stopSavedPreview();
      return;
    }
    stopSavedPreview();
    audioRef.current?.pause();
    setIsPlaying(false);
    const bytes = await window.peadded.readProjectMusicAudio(activeProject.id, trackSlot);
    if (!bytes) {
      onToast(tr(lang, 'ไม่พบไฟล์เสียงที่บันทึกไว้', 'Saved audio file not found'));
      return;
    }
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'audio/ogg' }));
    savedUrlRef.current = url;
    const audio = new Audio(url);
    audio.onended = () => setPreviewingSavedSlot(null);
    savedAudioRef.current = audio;
    setPreviewingSavedSlot(trackSlot);
    void audio.play();
  };

  const handleCancelEdit = () => {
    setEditingSlot(null);
    audioRef.current?.pause();
    setIsPlaying(false);
    setRawBytes(null);
    setPickedName('');
    setPickedSize(0);
    setPeaks([]);
    setDuration(0);
    setTrimStart(0);
    setTrimEnd(0);
    setCurrentTime(0);
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume));
    }
  }, [volume]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      const el = audioRef.current;
      if (!el) return;
      const t = el.currentTime;
      setCurrentTime(t);
      if (trimEnd > trimStart && t >= trimEnd) {
        if (loop) {
          el.currentTime = trimStart;
        } else {
          el.pause();
          setIsPlaying(false);
        }
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [isPlaying, loop, trimStart, trimEnd]);

  const handleChooseMode = async (next: 'replace' | 'keep') => {
    setChoice(next);
    if (activeProject) {
      const state = await window.peadded.setProjectMusicChoice(activeProject.id, next);
      onStateRefresh(state);
    }
  };

  const handleChangeProjectIcon = async (file?: File) => {
    if (!file || !activeProject) return;
    try {
      const dataUrl = await normalizePackIconFile(file, lang);
      const state = await window.peadded.setProjectIcon(activeProject.id, dataUrl);
      onStateRefresh(state);
      onToast(tr(lang, 'เปลี่ยนรูปโปรเจกต์แล้ว', 'Project image updated'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'เปลี่ยนรูปไม่สำเร็จ', 'Failed to update image'));
    }
  };

  const handlePickAudio = async () => {
    try {
      const picked = await window.peadded.pickAudioFile();
      if (!picked) return;
      const bytes = new Uint8Array(picked.bytes);
      await loadAudioBytesIntoEditor(bytes, picked.name);
    } catch (err) {
      onToast(
        err instanceof Error
          ? tr(lang, `อ่านไฟล์เสียงไม่ได้: ${err.message}`, `Failed to decode audio: ${err.message}`)
          : tr(lang, 'อ่านไฟล์เสียงไม่ได้', 'Failed to decode audio'),
      );
    }
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || duration <= 0) return;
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
    const el = audioRef.current;
    const clamped = Math.max(0, Math.min(duration, sec));
    setCurrentTime(clamped);
    if (el) el.currentTime = clamped;
  };

  const toggleSlotSelection = (id: MusicSlotId) => {
    setSelectedSlots((prev) => {
      if (prev.includes(id)) {
        // Keep at least 1 slot selected
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const allSlotsSelected = selectedSlots.length === ALL_SLOT_IDS.length;

  const handleSaveTrack = async () => {
    if (!activeProject || !rawBytes || selectedSlots.length === 0) return;
    setConverting(true);
    setProgressPct(5);
    setProgressText(tr(lang, 'เริ่มเตรียมไฟล์...', 'Preparing audio...'));
    try {
      const converted = await convertAudioBytesToOgg(
        rawBytes,
        {
          channels: 2,
          quality: 4,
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

      const primarySlot = selectedSlots[0];
      const res = await window.peadded.saveProjectMusic({
        projectId: activeProject.id,
        slot: primarySlot,
        slots: selectedSlots,
        previousSlot:
          editingSlot && !selectedSlots.includes(editingSlot) ? editingSlot : undefined,
        fileName: pickedName.trim() || 'custom_track.ogg',
        oggBytes: converted.oggBytes,
        durationSec: converted.durationSec,
        trimStartSec: trimStart,
        trimEndSec: trimEnd,
        loop,
        volume,
      });
      onStateRefresh(res.state);
      const wasEditing = editingSlot !== null;
      setEditingSlot(null);
      const slotDesc =
        selectedSlots.length === ALL_SLOT_IDS.length
          ? tr(lang, `ทุกช่องทั้งหมด (${selectedSlots.length} ช่อง)`, `all ${selectedSlots.length} slots`)
          : selectedSlots.length === 1
            ? selectedSlots[0]
            : tr(lang, `${selectedSlots.length} ช่องที่เลือก`, `${selectedSlots.length} selected slots`);
      onToast(
        wasEditing
          ? tr(lang, `บันทึกการแก้ไขเพลงลง ${slotDesc} แล้ว`, `Saved track changes to ${slotDesc}`)
          : tr(lang, `แทนที่เพลงลง ${slotDesc} แล้ว`, `Applied music to ${slotDesc}`),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'บันทึกเพลงไม่สำเร็จ', 'Failed to save track'));
    } finally {
      setConverting(false);
    }
  };

  const handleRemoveTrack = async (trackSlot: MusicSlotId) => {
    if (!activeProject) return;
    const state = await window.peadded.removeProjectMusic(activeProject.id, trackSlot);
    onStateRefresh(state);
    onToast(tr(lang, `ลบเพลงช่อง ${trackSlot} แล้ว`, `Removed track from ${trackSlot}`));
  };

  if (projects.length === 0) {
    return (
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <h1 className="page-title">{tr(lang, 'แต่งเพลงโปรเจกต์', 'Music Editor')}</h1>
            <p className="page-sub">
              {tr(lang, 'เลือกเปลี่ยนหรือคงเพลงเดิมสำหรับแพ็ก GUI ของคุณ', 'Replace or keep music inside your GUI pack')}
            </p>
          </div>
        </div>
        <div className="card">
          <div className="empty-state">
            <Layers size={24} strokeWidth={1.75} />
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
              {tr(lang, 'ยังไม่มีโปรเจกต์ GUI', 'No GUI projects yet')}
            </div>
            <div style={{ fontSize: 13 }}>
              {tr(
                lang,
                'สร้างและบันทึกโปรเจกต์ในหน้าสร้าง GUI หรือนำเข้าแพ็กก่อน แล้วค่อยเข้ามาปรับแต่งเพลง',
                'Create and save a project in GUI Creator or import a pack before editing its music.',
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 8 }}
              onClick={() => onNavigate('gui_creator')}
            >
              {tr(lang, 'ไปหน้าสร้าง GUI', 'Open GUI Creator')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {activeProject && (
            <div className="pack-thumb">
              {activeProject.iconDataUrl ? (
                <img src={activeProject.iconDataUrl} alt={activeProject.name} />
              ) : (
                <div className="pack-thumb-fallback">
                  <Music size={18} strokeWidth={1.75} />
                </div>
              )}
            </div>
          )}
          <div>
            <h1 className="page-title">{tr(lang, 'แต่งเพลงโปรเจกต์', 'Music Editor')}</h1>
            <p className="page-sub">
              {tr(
                lang,
                'เลือกเปลี่ยนเพลงหรือใช้เพลงเดิมของ GUI ตัดช่วง ปรับ Loop และแปลงเป็น .ogg',
                'Choose whether to replace GUI music, trim Waveform, set Loop, and encode to .ogg.',
              )}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ width: 210 }}
            value={activeProject?.id || ''}
            onChange={(e) => {
              const found = projects.find((p) => p.id === e.target.value);
              if (found) onSelectProject(found);
            }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {activeProject && (
            <label className="btn btn-sm" title={tr(lang, 'เปลี่ยนรูปหน้าปกโปรเจกต์', 'Change project image')}>
              <ImagePlus size={14} strokeWidth={1.75} />
              <span>{tr(lang, 'รูปโปรเจกต์', 'Project Image')}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  void handleChangeProjectIcon(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {choice !== 'ask' && (
            <button type="button" className="btn btn-sm" onClick={() => setChoice('ask')}>
              {tr(lang, 'เปลี่ยนตัวเลือกเพลง', 'Change Choice')}
            </button>
          )}
        </div>
      </div>

      {choice === 'ask' && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>
              {tr(lang, 'ต้องการเปลี่ยนเพลงหรือไม่?', 'Do you want to change the music?')}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              {tr(lang, 'โปรเจกต์ที่เลือก: ', 'Selected project: ')}
              <strong>{activeProject?.name}</strong> —{' '}
              {tr(
                lang,
                'เลือกได้ทันทีว่าจะแทนที่เพลงใหม่หรือคงเพลงเดิมของ GUI ไว้',
                'Choose whether to replace tracks now or keep the existing GUI music.',
              )}
            </p>
          </div>

          <div className="music-gate-grid">
            <button
              type="button"
              className="gate-card"
              onClick={() => void handleChooseMode('replace')}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--accent)' }}>
                <Music size={22} strokeWidth={1.75} />
                <ArrowRight size={17} strokeWidth={1.75} />
              </div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>
                {tr(lang, 'เปลี่ยนเพลง', 'Change Music')}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {tr(
                  lang,
                  'นำเข้าไฟล์ .mp3 / .ogg / .wav ดู Waveform ตัดช่วงที่ต้องการ ตั้ง Loop และปรับความดังแล้วแทนที่ในโปรเจกต์',
                  'Import .mp3 / .ogg / .wav, inspect Waveform, trim, adjust Loop and volume, and replace inside the pack.',
                )}
              </div>
            </button>

            <button
              type="button"
              className="gate-card"
              onClick={() => void handleChooseMode('keep')}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <SkipForward size={22} strokeWidth={1.75} />
                <ArrowRight size={17} strokeWidth={1.75} />
              </div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>
                {tr(lang, 'ไม่เปลี่ยนเพลง', 'Keep Existing Music')}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {tr(
                  lang,
                  'ข้ามขั้นตอนนี้และใช้เพลงเดิมของ GUI ต่อไปได้เลย สามารถกลับมาเปลี่ยนทีหลังได้ทุกเมื่อ',
                  'Skip this step and keep the GUI pack music as-is. You can change it later anytime.',
                )}
              </div>
            </button>
          </div>
        </div>
      )}

      {choice === 'keep' && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="tag tag-success">
              <Check size={13} strokeWidth={1.75} />
              {tr(lang, 'ใช้เพลงเดิมของ GUI', 'Using Original GUI Music')}
            </span>
          </div>
          <h2 style={{ fontSize: 17, fontWeight: 700 }}>
            {tr(
              lang,
              `ข้ามการเปลี่ยนเพลงสำหรับ "${activeProject?.name}" แล้ว`,
              `Skipped music replacement for "${activeProject?.name}"`,
            )}
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {tr(
              lang,
              'โปรเจกต์นี้จะไม่เขียนทับไฟล์เพลงเดิม คุณสามารถไปตรวจเช็ค Error หรือกลับไปส่งออกได้ทันที',
              'Original audio files stay untouched. Proceed to Error Checker or export your GUI pack.',
            )}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('error_checker')}
            >
              {tr(lang, 'ไปหน้าตรวจเช็ค Error', 'Open Error Checker')}
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('gui_creator')}>
              {tr(lang, 'กลับไปส่งออก GUI', 'Back to GUI Creator')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void handleChooseMode('replace')}
            >
              {tr(lang, 'เปลี่ยนใจ — ขอเปลี่ยนเพลง', 'Change Music Instead')}
            </button>
          </div>
        </div>
      )}

      {choice === 'replace' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="field-label" style={{ margin: 0 }}>
                    {tr(
                      lang,
                      `เลือกช่องที่จะใส่เพลงนี้ (${selectedSlots.length}/${SLOTS.length} ช่อง)`,
                      `Target Music Slots (${selectedSlots.length}/${SLOTS.length} selected)`,
                    )}
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm ${allSlotsSelected ? 'btn-primary' : ''}`}
                    style={{ height: 26, padding: '0 10px', fontSize: 11.5 }}
                    onClick={() =>
                      setSelectedSlots(allSlotsSelected ? ['custom.music.0'] : [...ALL_SLOT_IDS])
                    }
                  >
                    {allSlotsSelected
                      ? tr(lang, '✓ ใส่ทุกอันทั้งหมด (All)', '✓ Apply to All Slots')
                      : tr(lang, 'เอาเพลงนี้ใส่ทุกอันเลย (ทั้งหมด)', 'Apply to All Slots')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ height: 26, padding: '0 9px', fontSize: 11.5 }}
                    onClick={() => setSelectedSlots([...STUDIO_SLOT_IDS])}
                  >
                    {tr(lang, 'เฉพาะ GrangGlamTud (0–3)', 'Studio Slots (0–3)')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ height: 26, padding: '0 9px', fontSize: 11.5 }}
                    onClick={() => setSelectedSlots([...GAME_SLOT_IDS])}
                  >
                    {tr(lang, 'เฉพาะเพลงเกม (Menu + Game)', 'Game Music (Menu + Game)')}
                  </button>
                </div>

                <button type="button" className="btn btn-primary" onClick={() => void handlePickAudio()}>
                  <FolderOpen size={15} strokeWidth={1.75} />
                  <span>{tr(lang, 'เลือกไฟล์เพลง (.mp3/.ogg/.wav)', 'Pick Audio (.mp3/.ogg/.wav)')}</span>
                </button>
              </div>

              <div className="music-slot-grid">
                {SLOTS.map((s) => {
                  const checked = selectedSlots.includes(s.id);
                  const existing = activeProject?.tracks.find((t) => t.slot === s.id);
                  return (
                    <label
                      key={s.id}
                      className={`music-slot-card ${checked ? 'active' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSlotSelection(s.id)}
                        style={{ marginTop: 2, accentColor: 'var(--accent)', flexShrink: 0 }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                            {pickText(lang, s.label)}
                          </span>
                          {existing && (
                            <span
                              className="tag tag-success"
                              style={{ fontSize: 10, padding: '0 5px', maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis' }}
                              title={existing.fileName}
                            >
                              {existing.fileName}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {pickText(lang, s.hint)}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {editingSlot && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: 'var(--accent-soft)',
                  border: '1px solid var(--accent)',
                  fontSize: 12.5,
                }}
              >
                <span>
                  {tr(
                    lang,
                    `กำลังแก้ไขเพลงที่บันทึกไว้ในช่อง ${editingSlot} — สามารถเปลี่ยนชื่อ ตัดช่วง ปรับความดัง ย้ายช่อง หรือเลือกไฟล์ใหม่แล้วกดบันทึกได้เลย`,
                    `Editing saved track from ${editingSlot} — rename, re-trim, adjust volume, move slot, or pick a new file and save.`,
                  )}
                </span>
                <button type="button" className="btn btn-sm" onClick={handleCancelEdit}>
                  <X size={13} strokeWidth={1.75} />
                  <span>{tr(lang, 'ยกเลิกแก้ไข', 'Cancel Edit')}</span>
                </button>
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
                    <button type="button" className="btn btn-primary" onClick={togglePlay}>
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
                        style={{ height: 30, fontSize: 13, fontWeight: 600, maxWidth: 320 }}
                        value={pickedName}
                        onChange={(e) => setPickedName(e.target.value)}
                        placeholder={tr(lang, 'ชื่อเพลง', 'Track name')}
                      />
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {formatBytes(pickedSize)} · {tr(lang, 'ช่วงที่เลือก', 'Selected')}{' '}
                        {formatDuration(trimStart)} – {formatDuration(trimEnd)} (
                        {tr(lang, 'ยาว', 'length')} {formatDuration(Math.max(0, trimEnd - trimStart))})
                      </div>
                    </div>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: 'var(--text-secondary)' }}>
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

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
                  <div className="field">
                    <label className="field-label">
                      <span>{tr(lang, 'จุดเริ่มต้น', 'Trim Start')}</span>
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
                      <span>{tr(lang, 'จุดสิ้นสุด', 'Trim End')}</span>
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

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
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
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    paddingTop: 8,
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                      <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
                      <Repeat size={14} strokeWidth={1.75} />
                      <span>{tr(lang, 'เล่นวนซ้ำ (Loop)', 'Loop Track')}</span>
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={normalize}
                        onChange={(e) => setNormalize(e.target.checked)}
                      />
                      <span>{tr(lang, 'ปรับความดังอัตโนมัติ', 'Auto Normalize')}</span>
                    </label>
                  </div>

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
                        {editingSlot
                          ? allSlotsSelected
                            ? tr(lang, `บันทึกการแก้ไขลงทุกช่อง (${selectedSlots.length} ช่อง)`, `Save Changes to All (${selectedSlots.length})`)
                            : selectedSlots.length > 1
                              ? tr(lang, `บันทึกการแก้ไขลง ${selectedSlots.length} ช่อง (.ogg)`, `Save Changes to ${selectedSlots.length} Slots (.ogg)`)
                              : tr(lang, 'บันทึกการแก้ไขเพลง (.ogg)', 'Save Track Changes (.ogg)')
                          : allSlotsSelected
                            ? tr(lang, `ใส่เพลงนี้ทุกช่องทั้งหมด (${selectedSlots.length} ช่อง)`, `Apply to All ${selectedSlots.length} Slots (.ogg)`)
                            : selectedSlots.length > 1
                              ? tr(lang, `ใส่เพลงลง ${selectedSlots.length} ช่องที่เลือก (.ogg)`, `Apply to ${selectedSlots.length} Slots (.ogg)`)
                              : tr(lang, 'แทนที่เพลงในโปรเจกต์ (.ogg)', 'Replace Track in Project (.ogg)')}
                      </span>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="empty-state">
                <Music size={22} strokeWidth={1.75} />
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {tr(lang, 'เลือกไฟล์เพลงเพื่อแสดง Waveform', 'Pick an audio file to load Waveform')}
                </div>
                <div style={{ fontSize: 12 }}>
                  {tr(
                    lang,
                    'รองรับ .mp3, .ogg และ .wav ระบบจะแปลงเป็น Ogg Vorbis 44.1kHz พร้อมใช้ใน Minecraft Bedrock',
                    'Supports .mp3, .ogg, and .wav. Encodes to 44.1kHz Ogg Vorbis ready for Minecraft Bedrock.',
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="card-compact">
            <div className="card-title-row" style={{ marginBottom: 10 }}>
              <span className="card-title" style={{ fontSize: 14 }}>
                {tr(
                  lang,
                  `เพลงที่บันทึกไว้ในโปรเจกต์นี้ (${activeProject?.tracks.length || 0})`,
                  `Saved Tracks in This Project (${activeProject?.tracks.length || 0})`,
                )}
              </span>
            </div>

            {!activeProject || activeProject.tracks.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {tr(lang, 'ยังไม่มีเพลงที่แทนที่ในโปรเจกต์นี้', 'No replaced tracks in this project yet.')}
              </div>
            ) : (
              <div className="activity-list">
                {activeProject.tracks.map((trItem) => {
                  const isEditingThis = editingSlot === trItem.slot;
                  const isLoadingThis = loadingTrackSlot === trItem.slot;
                  const isPlayingThis = previewingSavedSlot === trItem.slot;
                  return (
                    <div
                      key={trItem.slot}
                      className="activity-row"
                      style={
                        isEditingThis
                          ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' }
                          : undefined
                      }
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{trItem.fileName}</span>
                          {isEditingThis && (
                            <span className="tag tag-accent">
                              {tr(lang, 'กำลังแก้ไข', 'Editing')}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {trItem.slot} · {trItem.relativePath} · {formatDuration(trItem.durationSec)} ·{' '}
                          {tr(lang, 'ดัง', 'Vol')} {Math.round(trItem.volume * 100)}%{' '}
                          {trItem.loop ? '· Loop' : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => void handleToggleSavedPreview(trItem.slot)}
                          title={isPlayingThis ? tr(lang, 'หยุดฟัง', 'Stop') : tr(lang, 'ฟังเพลง', 'Play')}
                        >
                          {isPlayingThis ? <Pause size={13} strokeWidth={1.75} /> : <Play size={13} strokeWidth={1.75} />}
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${isEditingThis ? 'btn-primary' : ''}`}
                          disabled={isLoadingThis}
                          onClick={() => void handleEditSavedTrack(trItem)}
                        >
                          {isLoadingThis ? (
                            <Loader2 size={13} strokeWidth={1.75} className="spin" />
                          ) : (
                            <Pencil size={13} strokeWidth={1.75} />
                          )}
                          <span>{tr(lang, 'แก้ไข', 'Edit')}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            if (editingSlot === trItem.slot) handleCancelEdit();
                            void handleRemoveTrack(trItem.slot);
                          }}
                        >
                          <Trash2 size={13} strokeWidth={1.75} />
                          <span>{tr(lang, 'ลบ', 'Remove')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
