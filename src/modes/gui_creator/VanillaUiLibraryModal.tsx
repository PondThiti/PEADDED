import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Copy,
  FileCode2,
  FolderOpen,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { tr } from '../../shared/i18n';
import { removeTrailingCommas, stripJsonComments } from '../../shared/jsonUtils';
import type {
  AppLanguage,
  CustomVanillaUiOverride,
  GuiScreenId,
  VanillaGameDataSnapshot,
  VanillaUiFileSummary,
} from '../../shared/types';

interface VanillaUiLibraryModalProps {
  lang: AppLanguage;
  vanillaData: VanillaGameDataSnapshot | null;
  customOverrides: Record<string, CustomVanillaUiOverride>;
  onSaveOverride: (relPath: string, override: CustomVanillaUiOverride) => void;
  onRemoveOverride: (relPath: string) => void;
  onJumpVisualScreen: (screenId: GuiScreenId) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type CategoryFilter = 'all' | VanillaUiFileSummary['category'] | 'customized';

const CATEGORY_TABS: Array<{ id: CategoryFilter; th: string; en: string }> = [
  { id: 'all', th: 'ทั้งหมด', en: 'All' },
  { id: 'customized', th: 'ที่ปรับแต่งแล้ว', en: 'Customized' },
  { id: 'menu', th: 'เมนู', en: 'Menus' },
  { id: 'container', th: 'กระเป๋า/กล่อง', en: 'Containers' },
  { id: 'gameplay', th: 'HUD/เกม', en: 'Gameplay' },
  { id: 'workstation', th: 'โต๊ะ/เตา', en: 'Workstations' },
  { id: 'settings', th: 'ตั้งค่า', en: 'Settings' },
  { id: 'dialog', th: 'หน้าต่าง', en: 'Dialogs' },
  { id: 'store', th: 'ร้านค้า', en: 'Store' },
  { id: 'common', th: 'Common', en: 'Common' },
];

function buildStarterOverrideJson(file: VanillaUiFileSummary): string {
  const firstRoot = file.rootControls[0] || `${file.namespace}_screen`;
  const template: Record<string, unknown> = {
    namespace: file.namespace,
    [firstRoot]: {
      $screen_background_alpha: 0.65,
    },
  };
  return JSON.stringify(template, null, 2);
}

export function VanillaUiLibraryModal({
  lang,
  vanillaData,
  customOverrides,
  onSaveOverride,
  onRemoveOverride,
  onJumpVisualScreen,
  onClose,
  onToast,
}: VanillaUiLibraryModalProps) {
  const files = vanillaData?.vanillaUiFiles || [];
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedRelPath, setSelectedRelPath] = useState<string>(files[0]?.relPath || '');
  const [viewTab, setViewTab] = useState<'vanilla' | 'override'>('vanilla');
  const [vanillaCache, setVanillaCache] = useState<Record<string, string>>({});
  const [loadingSource, setLoadingSource] = useState(false);

  const [draftJson, setDraftJson] = useState('');
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const customizedCount = useMemo(
    () => Object.values(customOverrides).filter((o) => o && o.jsonText.trim()).length,
    [customOverrides],
  );

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (category === 'customized') {
        if (!customOverrides[f.relPath]) return false;
      } else if (category !== 'all' && f.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        f.relPath.toLowerCase().includes(q) ||
        f.namespace.toLowerCase().includes(q) ||
        f.rootControls.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [category, customOverrides, files, search]);

  const selectedFile = useMemo(
    () => files.find((f) => f.relPath === selectedRelPath) || filteredFiles[0] || null,
    [files, filteredFiles, selectedRelPath],
  );

  // Sync draft editor whenever selected file changes
  useEffect(() => {
    if (!selectedFile) return;
    const existing = customOverrides[selectedFile.relPath];
    if (existing) {
      setDraftJson(existing.jsonText);
      setDraftEnabled(existing.enabled);
    } else {
      setDraftJson(buildStarterOverrideJson(selectedFile));
      setDraftEnabled(true);
    }
    setJsonError(null);
  }, [selectedFile?.relPath, customOverrides]);

  // Fetch vanilla file content on demand
  useEffect(() => {
    if (!selectedFile) return;
    const rel = selectedFile.relPath;
    if (vanillaCache[rel] !== undefined) return;
    let cancelled = false;
    setLoadingSource(true);
    void window.peadded
      .readVanillaUiFile(rel)
      .then((res) => {
        if (cancelled) return;
        setVanillaCache((prev) => ({
          ...prev,
          [rel]:
            res?.content ||
            tr(
              lang,
              '// ไม่พบไฟล์ต้นฉบับในเครื่อง — ยังสามารถเขียน Override JSON โดยใช้ namespace และ root control ด้านบนได้',
              '// Vanilla source not found locally — you can still author an Override JSON using the namespace & root controls above.',
            ),
        }));
      })
      .finally(() => {
        if (!cancelled) setLoadingSource(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lang, selectedFile, vanillaCache]);

  const validateAndParse = (text: string): { ok: true; obj: Record<string, unknown> } | { ok: false; err: string } => {
    try {
      const cleaned = removeTrailingCommas(stripJsonComments(text));
      const parsed = JSON.parse(cleaned) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          ok: false,
          err: tr(lang, 'JSON ต้องเป็น Object { ... }', 'JSON root must be an Object { ... }'),
        };
      }
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.namespace !== 'string' || !obj.namespace.trim()) {
        return {
          ok: false,
          err: tr(
            lang,
            'ต้องมีฟิลด์ "namespace" ตรงกับไฟล์ UI ในเกม',
            'Must include a "namespace" string matching the vanilla UI file',
          ),
        };
      }
      return { ok: true, obj };
    } catch (err) {
      return {
        ok: false,
        err: err instanceof Error ? err.message : tr(lang, 'รูปแบบ JSON ไม่ถูกต้อง', 'Invalid JSON syntax'),
      };
    }
  };

  const handleSave = () => {
    if (!selectedFile) return;
    const res = validateAndParse(draftJson);
    if (!res.ok) {
      setJsonError(res.err);
      return;
    }
    setJsonError(null);
    onSaveOverride(selectedFile.relPath, {
      relPath: selectedFile.relPath,
      namespace: String(res.obj.namespace || selectedFile.namespace),
      jsonText: draftJson,
      enabled: draftEnabled,
    });
    onToast(
      tr(
        lang,
        `บันทึก Override สำหรับ ${selectedFile.relPath} แล้ว (กดบันทึกโปรเจกต์เพื่อเขียนลงแพ็ก)`,
        `Saved override for ${selectedFile.relPath} (click Save Project to write to pack)`,
      ),
    );
  };

  const handleFormatJson = () => {
    const res = validateAndParse(draftJson);
    if (!res.ok) {
      setJsonError(res.err);
      return;
    }
    setJsonError(null);
    setDraftJson(JSON.stringify(res.obj, null, 2));
  };

  const handleCopyVanilla = async () => {
    if (!selectedFile) return;
    const text = vanillaCache[selectedFile.relPath];
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      onToast(tr(lang, `คัดลอกโค้ด ${selectedFile.fileName} แล้ว`, `Copied ${selectedFile.fileName}`));
    } catch {
      // ignore clipboard errors
    }
  };

  const existingOverride = selectedFile ? customOverrides[selectedFile.relPath] : undefined;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card vanilla-ui-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={tr(lang, 'คลัง UI ทั้งหมดจากเกม Minecraft', 'Minecraft Game UI Library')}
      >
        <div className="vanilla-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div className="launch-card-icon" style={{ width: 34, height: 34 }}>
              <Layers size={18} strokeWidth={1.75} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
                  {tr(lang, 'คลัง UI ทั้งหมดจากเกม Minecraft Bedrock', 'All Minecraft Bedrock Game UIs')}
                </h2>
                <span className="tag tag-accent">{files.length} {tr(lang, 'ไฟล์', 'files')}</span>
                {customizedCount > 0 && (
                  <span className="tag tag-success">
                    {tr(lang, `ปรับแต่งแล้ว ${customizedCount}`, `${customizedCount} customized`)}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                {vanillaData?.loadedFromGame
                  ? tr(
                      lang,
                      `ดึงไฟล์จริงจากเครื่อง: ${vanillaData.gameDataDir}`,
                      `Loaded live from installed game: ${vanillaData.gameDataDir}`,
                    )
                  : tr(
                      lang,
                      'ใช้ฐานข้อมูล UI มาตรฐาน (หากติดตั้ง Minecraft Bedrock ไว้บนเครื่องจะดึงไฟล์จริงให้อัตโนมัติ)',
                      'Using built-in vanilla UI catalog (auto-reads installed Minecraft Bedrock data when available)',
                    )}
              </div>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} title={tr(lang, 'ปิด', 'Close')}>
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="vanilla-modal-toolbar">
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
            <Search
              size={14}
              strokeWidth={1.75}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32, height: 32, fontSize: 12.5 }}
              placeholder={tr(lang, 'ค้นหาชื่อไฟล์, namespace หรือ control...', 'Search file, namespace, or control...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', flex: 1 }}>
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`screen-tab-pill ${category === tab.id ? 'active' : ''}`}
                style={{ height: 28, fontSize: 11.5 }}
                onClick={() => setCategory(tab.id)}
              >
                <span>{tr(lang, tab.th, tab.en)}</span>
                {tab.id === 'customized' && customizedCount > 0 && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>({customizedCount})</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="vanilla-modal-body">
          <div className="vanilla-file-list">
            {filteredFiles.length === 0 ? (
              <div className="empty-state" style={{ margin: 8 }}>
                <FolderOpen size={20} strokeWidth={1.6} />
                <span style={{ fontSize: 12 }}>
                  {tr(lang, 'ไม่พบไฟล์ UI ที่ตรงกับการค้นหา', 'No UI files match your filter')}
                </span>
              </div>
            ) : (
              filteredFiles.map((f) => {
                const isSel = selectedFile?.relPath === f.relPath;
                const hasCustom = Boolean(customOverrides[f.relPath]);
                const customOn = Boolean(customOverrides[f.relPath]?.enabled);
                return (
                  <button
                    key={f.relPath}
                    type="button"
                    className={`vanilla-file-row ${isSel ? 'active' : ''}`}
                    onClick={() => setSelectedRelPath(f.relPath)}
                  >
                    <div style={{ minWidth: 0, textAlign: 'left' }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          fontFamily: 'var(--font-mono)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {f.relPath}
                      </div>
                      <div
                        style={{
                          fontSize: 10.5,
                          color: 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                        }}
                      >
                        <span>ns: {f.namespace}</span>
                        <span>·</span>
                        <span>{f.controlCount} controls</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      {f.linkedScreenId && (
                        <span
                          className="tag tag-accent"
                          style={{ fontSize: 9.5, padding: '1px 5px' }}
                          title={tr(lang, 'มีตัวแก้แบบลากวางในหน้า GUI Creator', 'Has visual drag-and-drop editor')}
                        >
                          Visual
                        </span>
                      )}
                      {hasCustom && (
                        <span
                          className={`screen-status-dot ${customOn ? 'on' : ''}`}
                          title={
                            customOn
                              ? tr(lang, 'เปิดใช้ Override อยู่', 'Override enabled')
                              : tr(lang, 'บันทึก Override ไว้ (ปิดอยู่)', 'Override saved (disabled)')
                          }
                        />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="vanilla-file-inspector">
            {selectedFile ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 10,
                    flexWrap: 'wrap',
                    paddingBottom: 10,
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <FileCode2 size={15} strokeWidth={1.75} color="var(--accent)" />
                      <span style={{ fontSize: 13.5, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                        {selectedFile.relPath}
                      </span>
                      <span className="tag tag-neutral" style={{ fontFamily: 'var(--font-mono)' }}>
                        namespace: {selectedFile.namespace}
                      </span>
                    </div>
                    {selectedFile.rootControls.length > 0 && (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                        {selectedFile.rootControls.slice(0, 8).map((ctrl) => (
                          <span
                            key={ctrl}
                            style={{
                              fontSize: 10.5,
                              fontFamily: 'var(--font-mono)',
                              padding: '1px 6px',
                              borderRadius: 4,
                              background: 'var(--bg-surface-2)',
                              border: '1px solid var(--border-subtle)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {ctrl}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {selectedFile.linkedScreenId && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          onJumpVisualScreen(selectedFile.linkedScreenId!);
                          onClose();
                        }}
                      >
                        <Sparkles size={13} strokeWidth={1.75} />
                        <span>{tr(lang, 'เปิดในตัวแก้แบบลากวาง', 'Open in Visual Editor')}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div className="segmented-tabs" style={{ width: 340, maxWidth: '100%' }}>
                    <button
                      type="button"
                      className={`segmented-tab ${viewTab === 'vanilla' ? 'active' : ''}`}
                      onClick={() => setViewTab('vanilla')}
                    >
                      <Code2 size={13} strokeWidth={1.75} />
                      <span>{tr(lang, 'โค้ดจริงจากเกม (ตัวอย่าง)', 'Vanilla Game Source')}</span>
                    </button>
                    <button
                      type="button"
                      className={`segmented-tab ${viewTab === 'override' ? 'active' : ''}`}
                      onClick={() => setViewTab('override')}
                    >
                      <Wand2 size={13} strokeWidth={1.75} />
                      <span>
                        {tr(lang, 'ปรับแต่งในแพ็ก', 'Pack Override')}
                        {existingOverride ? ' ✓' : ''}
                      </span>
                    </button>
                  </div>

                  {viewTab === 'vanilla' ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void handleCopyVanilla()}
                        disabled={!vanillaCache[selectedFile.relPath]}
                      >
                        <Copy size={12} strokeWidth={1.75} />
                        <span>{tr(lang, 'คัดลอก', 'Copy')}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => setViewTab('override')}
                      >
                        <Wand2 size={12} strokeWidth={1.75} />
                        <span>{tr(lang, 'สร้าง Override ไฟล์นี้', 'Customize This File')}</span>
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button type="button" className="btn btn-sm" onClick={handleFormatJson}>
                        <span>{tr(lang, 'ตรวจ & จัดรูปแบบ JSON', 'Validate & Format')}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setDraftJson(buildStarterOverrideJson(selectedFile));
                          setJsonError(null);
                        }}
                      >
                        <span>{tr(lang, 'โครงเริ่มต้น', 'Starter Template')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {viewTab === 'vanilla' ? (
                  <div className="vanilla-code-viewer">
                    {loadingSource && !vanillaCache[selectedFile.relPath] ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 16 }}>
                        <Loader2 size={15} className="spin" />
                        <span>{tr(lang, 'กำลังอ่านไฟล์จาก Minecraft...', 'Reading from Minecraft...')}</span>
                      </div>
                    ) : (
                      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {vanillaCache[selectedFile.relPath] || ''}
                      </pre>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {tr(
                        lang,
                        'เขียน JSON UI Override ของไฟล์นี้ (จะถูกส่งออกไปยังแพ็กโดยตรงในตำแหน่งเดียวกัน พร้อมลงทะเบียนใน _ui_defs อัตโนมัติ)',
                        'Write a Bedrock JSON UI override for this file (exported directly into the pack at the same path).',
                      )}
                    </div>

                    <textarea
                      className="textarea"
                      style={{
                        flex: 1,
                        minHeight: 230,
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12,
                        lineHeight: 1.45,
                      }}
                      spellCheck={false}
                      value={draftJson}
                      onChange={(e) => {
                        setDraftJson(e.target.value);
                        if (jsonError) setJsonError(null);
                      }}
                    />

                    {jsonError && (
                      <div className="ai-diag-box err" style={{ fontSize: 11.5 }}>
                        {jsonError}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={draftEnabled}
                          onChange={(e) => setDraftEnabled(e.target.checked)}
                        />
                        <span>{tr(lang, 'เปิดใช้งาน Override นี้ตอนส่งออก', 'Include this override on export')}</span>
                      </label>

                      <div style={{ display: 'flex', gap: 6 }}>
                        {existingOverride && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              onRemoveOverride(selectedFile.relPath);
                              onToast(
                                tr(
                                  lang,
                                  `ลบ Override ของ ${selectedFile.relPath} แล้ว`,
                                  `Removed override for ${selectedFile.relPath}`,
                                ),
                              );
                            }}
                          >
                            <Trash2 size={13} strokeWidth={1.75} />
                            <span>{tr(lang, 'ลบ Override', 'Remove')}</span>
                          </button>
                        )}
                        <button type="button" className="btn btn-sm btn-primary" onClick={handleSave}>
                          <CheckCircle2 size={13} strokeWidth={1.75} />
                          <span>{tr(lang, 'บันทึก Override นี้', 'Save Override')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="empty-state" style={{ flex: 1, justifyContent: 'center' }}>
                <FileCode2 size={24} strokeWidth={1.5} />
                <span>{tr(lang, 'เลือกไฟล์ UI ด้านซ้ายเพื่อดูตัวอย่างหรือปรับแต่ง', 'Select a UI file on the left to inspect or customize')}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
