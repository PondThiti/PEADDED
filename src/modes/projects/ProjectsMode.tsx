import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Disc3,
  FolderKanban,
  FolderOpen,
  ImagePlus,
  Layers,
  Loader2,
  Music,
  Package,
  PackagePlus,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { getPresetLabel, tr } from '../../shared/i18n';
import type {
  AppLanguage,
  InstalledPackEntry,
  McpeMusicState,
  ModeId,
  ProjectRecord,
} from '../../shared/types';
import { formatRelativeTime } from '../../renderer/utils/format';
import { normalizePackIconFile } from '../../renderer/utils/mediaProcessor';

type DeleteTarget =
  | { kind: 'project'; project: ProjectRecord }
  | { kind: 'mcpe_music'; music: McpeMusicState }
  | { kind: 'installed_pack'; pack: InstalledPackEntry };

interface ProjectsModeProps {
  lang: AppLanguage;
  projects: ProjectRecord[];
  activeProjectId: string | null;
  resourcePacksDir: string;
  onSelectProject: (project: ProjectRecord, targetMode?: ModeId) => void;
  onStateRefresh: (state: Awaited<ReturnType<typeof window.peadded.getAppState>>) => void;
  onCreateNewGui: () => void;
  onOpenMcpeMusic: () => void;
  onScanExternalDir: (dirPath: string, name: string) => void;
  onPathDeleted?: (dirPath: string) => void;
  onToast: (msg: string) => void;
}

export function ProjectsMode({
  lang,
  projects,
  activeProjectId,
  resourcePacksDir,
  onSelectProject,
  onStateRefresh,
  onCreateNewGui,
  onOpenMcpeMusic,
  onScanExternalDir,
  onPathDeleted,
  onToast,
}: ProjectsModeProps) {
  const [installedPacks, setInstalledPacks] = useState<InstalledPackEntry[]>([]);
  const [mcpeMusic, setMcpeMusic] = useState<McpeMusicState | null>(null);
  const [loadingInstalled, setLoadingInstalled] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deletePermanent, setDeletePermanent] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadInstalled = async () => {
    setLoadingInstalled(true);
    try {
      const [list, musicSt] = await Promise.all([
        window.peadded.listInstalledPacks(),
        window.peadded.getMcpeMusicState(),
      ]);
      setInstalledPacks(list);
      setMcpeMusic(musicSt);
    } finally {
      setLoadingInstalled(false);
    }
  };

  useEffect(() => {
    void loadInstalled();
  }, [resourcePacksDir]);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deleting]);

  const handleImport = async () => {
    try {
      const res = await window.peadded.importPackToProjects();
      onStateRefresh(res.state);
      if (res.project) {
        onToast(
          tr(
            lang,
            `นำเข้า "${res.project.name}" เข้าสู่โปรเจกต์แล้ว`,
            `Imported "${res.project.name}" into projects`,
          ),
        );
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'นำเข้าไม่สำเร็จ', 'Import failed'));
    }
  };

  const handleInstallMcpack = async () => {
    try {
      const res = await window.peadded.installMcpackFile();
      onStateRefresh(res.state);
      if (res.installedPath) {
        onToast(
          tr(
            lang,
            `ติดตั้ง "${res.packName || 'แพ็ก'}" ลง Minecraft แล้ว`,
            `Installed "${res.packName || 'pack'}" to Minecraft`,
          ),
        );
        void loadInstalled();
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'ติดตั้งไม่สำเร็จ', 'Install failed'));
    }
  };

  const openDeleteModal = (target: DeleteTarget) => {
    setDeleteTarget(target);
    setDeletePermanent(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'project') {
        const proj = deleteTarget.project;
        const state = await window.peadded.deleteProject(proj.id, deletePermanent);
        onStateRefresh(state);
        onPathDeleted?.(proj.dirPath);
        onToast(
          deletePermanent
            ? tr(
                lang,
                `ลบโปรเจกต์ "${proj.name}" ถาวรแล้ว`,
                `Permanently deleted project "${proj.name}"`,
              )
            : tr(
                lang,
                `ย้ายโปรเจกต์ "${proj.name}" ไปที่ถังขยะแล้ว`,
                `Moved project "${proj.name}" to Recycle Bin`,
              ),
        );
      } else if (deleteTarget.kind === 'mcpe_music') {
        const musicName = deleteTarget.music.packName;
        const installedPath = deleteTarget.music.installedPath;
        const res = await window.peadded.deleteMcpeMusicProject(deletePermanent);
        setMcpeMusic(res.musicState);
        onStateRefresh(res.state);
        if (installedPath) onPathDeleted?.(installedPath);
        await loadInstalled();
        onToast(
          deletePermanent
            ? tr(
                lang,
                `ลบโปรเจกต์ "${musicName}" ถาวรแล้ว`,
                `Permanently deleted "${musicName}"`,
              )
            : tr(
                lang,
                `ย้ายไฟล์ "${musicName}" ไปที่ถังขยะแล้ว`,
                `Moved "${musicName}" files to Recycle Bin`,
              ),
        );
      } else {
        const pack = deleteTarget.pack;
        const res = await window.peadded.deleteInstalledPack(pack.dirPath, deletePermanent);
        onStateRefresh(res.state);
        onPathDeleted?.(pack.dirPath);
        await loadInstalled();
        onToast(
          deletePermanent
            ? tr(
                lang,
                `ลบ Addon "${pack.name}" ถาวรแล้ว`,
                `Permanently deleted addon "${pack.name}"`,
              )
            : tr(
                lang,
                `ย้าย Addon "${pack.name}" ไปที่ถังขยะแล้ว`,
                `Moved addon "${pack.name}" to Recycle Bin`,
              ),
        );
      }
      setDeleteTarget(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'ลบไม่สำเร็จ', 'Delete failed'));
    } finally {
      setDeleting(false);
    }
  };

  const handleChangeProjectIcon = async (project: ProjectRecord, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await normalizePackIconFile(file, lang);
      const state = await window.peadded.setProjectIcon(project.id, dataUrl);
      onStateRefresh(state);
      onToast(
        tr(lang, `เปลี่ยนรูปโปรเจกต์ "${project.name}" แล้ว`, `Updated image for "${project.name}"`),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'เปลี่ยนรูปไม่สำเร็จ', 'Failed to update image'));
    }
  };

  const handleChangeMusicIcon = async (file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await normalizePackIconFile(file, lang);
      const res = await window.peadded.setMcpeMusicIcon(dataUrl);
      setMcpeMusic(res.musicState);
      onStateRefresh(res.state);
      onToast(tr(lang, 'เปลี่ยนรูปโปรเจกต์เพลง MCPE แล้ว', 'Updated MCPE Music Studio image'));
      void loadInstalled();
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'เปลี่ยนรูปไม่สำเร็จ', 'Failed to update image'));
    }
  };

  const showMcpeMusicRow = Boolean(mcpeMusic && !mcpeMusic.hiddenInProjects);

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">{tr(lang, 'คลัง & โปรเจกต์', 'Assets / Projects')}</h1>
          <p className="page-sub">
            {tr(
              lang,
              'จัดการโปรเจกต์ GUI และเพลง ตั้งรูปหน้าปก และจัดการหรือลบ Addon ใน Minecraft ได้โดยตรง',
              'Manage GUI & Music projects with custom cover images, and inspect or delete installed Minecraft addons.',
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => void handleImport()}>
            <Upload size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'นำเข้า .mcpack', 'Import .mcpack')}</span>
          </button>
          <button type="button" className="btn" onClick={() => void handleInstallMcpack()}>
            <PackagePlus size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'ติดตั้งเข้า Minecraft', 'Install to Minecraft')}</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onCreateNewGui}>
            <Plus size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'สร้าง GUI ใหม่', 'New GUI Project')}</span>
          </button>
        </div>
      </div>

      {/* PEADDED Projects (GUI + MCPE Music Pack) */}
      <section className="card">
        <div className="card-title-row">
          <h2 className="card-title">
            {tr(
              lang,
              `โปรเจกต์ใน PEADDED (${projects.length + (showMcpeMusicRow ? 1 : 0)})`,
              `PEADDED Projects (${projects.length + (showMcpeMusicRow ? 1 : 0)})`,
            )}
          </h2>
        </div>

        <div className="activity-list">
          {/* MCPE Music Studio Project Row */}
          {showMcpeMusicRow && mcpeMusic && (
            <div
              className="activity-row"
              style={{ alignItems: 'center', flexWrap: 'wrap', gap: 12 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 240, flex: 1 }}>
                <div className="pack-thumb">
                  {mcpeMusic.iconDataUrl ? (
                    <img src={mcpeMusic.iconDataUrl} alt={mcpeMusic.packName} />
                  ) : (
                    <div className="pack-thumb-fallback">
                      <Disc3 size={20} strokeWidth={1.75} />
                    </div>
                  )}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{mcpeMusic.packName}</span>
                    <span className="tag tag-accent">{tr(lang, 'โปรเจกต์เพลง MCPE', 'MCPE Music')}</span>
                    <span className="tag tag-neutral">
                      {tr(
                        lang,
                        `${mcpeMusic.replacements.length} เพลง`,
                        `${mcpeMusic.replacements.length} tracks`,
                      )}
                    </span>
                    {mcpeMusic.isInstalledInMinecraft && (
                      <span className="tag tag-success">{tr(lang, 'ติดตั้งในเกมแล้ว', 'Installed')}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {tr(
                      lang,
                      'แพ็กแทนที่เพลงในเกม Minecraft Bedrock — เปลี่ยนรูปหน้าปก (pack_icon.png) ได้เอง',
                      'In-game Minecraft Bedrock music replacement pack — supports custom pack_icon.png',
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <label className="btn btn-sm" title={tr(lang, 'เพิ่มหรือเปลี่ยนรูปโปรเจกต์เพลง', 'Set Music project image')}>
                  <ImagePlus size={13} strokeWidth={1.75} />
                  <span>{tr(lang, 'เปลี่ยนรูป', 'Set Image')}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void handleChangeMusicIcon(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button type="button" className="btn btn-sm" onClick={onOpenMcpeMusic}>
                  <Disc3 size={13} strokeWidth={1.75} />
                  <span>{tr(lang, 'เปิดสตูดิโอเพลง', 'Open Music Studio')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => openDeleteModal({ kind: 'mcpe_music', music: mcpeMusic })}
                  title={tr(lang, 'ลบโปรเจกต์เพลง MCPE', 'Delete MCPE Music project')}
                >
                  <Trash2 size={13} strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}

          {projects.length === 0 ? (
            <div className="empty-state">
              <FolderKanban size={24} strokeWidth={1.75} />
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                {tr(lang, 'ยังไม่มีโปรเจกต์ GUI', 'No GUI projects yet')}
              </div>
              <div style={{ fontSize: 12.5 }}>
                {tr(
                  lang,
                  'กด "สร้าง GUI ใหม่" เพื่อเริ่มสร้างแพ็กสไตล์ GrangGlamTud Studio หรือนำเข้าไฟล์ .mcpack ที่มีอยู่',
                  'Click "New GUI Project" to build a GrangGlamTud Studio pack or import an existing .mcpack.',
                )}
              </div>
            </div>
          ) : (
            projects.map((p) => {
              const isSelected = p.id === activeProjectId;
              const bgMediaTag =
                p.guiConfig.bgMediaType === 'video'
                  ? 'VIDEO'
                  : p.guiConfig.bgMediaType === 'gif'
                    ? 'GIF'
                    : null;
              return (
                <div
                  key={p.id}
                  className="activity-row"
                  style={{
                    borderColor: isSelected ? 'var(--accent)' : undefined,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 240, flex: 1 }}>
                    <div className="pack-thumb">
                      {p.iconDataUrl ? (
                        <img src={p.iconDataUrl} alt={p.name} />
                      ) : (
                        <div className="pack-thumb-fallback">
                          <Layers size={20} strokeWidth={1.75} />
                        </div>
                      )}
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{p.name}</span>
                        <span className="tag tag-neutral">
                          {bgMediaTag || getPresetLabel(lang, p.guiConfig.animePreset)}
                        </span>
                        {p.guiConfig.customAnimEnabled && (
                          <span className="tag tag-accent">Green Screen</span>
                        )}
                        {p.tracks.length > 0 && (
                          <span className="tag tag-accent">
                            {tr(lang, `${p.tracks.length} เพลง`, `${p.tracks.length} tracks`)}
                          </span>
                        )}
                        {p.lastErrorCount > 0 ? (
                          <span className="tag tag-error">{p.lastErrorCount} Error</span>
                        ) : (
                          <span className="tag tag-success">0 Error</span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                          marginTop: 3,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {tr(lang, 'แก้ไขล่าสุด', 'Updated')} {formatRelativeTime(p.updatedAt, lang)} ·{' '}
                        {p.dirPath}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <label
                      className="btn btn-sm"
                      title={tr(lang, 'เพิ่มหรือเปลี่ยนรูปหน้าปกโปรเจกต์', 'Set project cover image')}
                    >
                      <ImagePlus size={13} strokeWidth={1.75} />
                      <span>{tr(lang, 'เปลี่ยนรูป', 'Set Image')}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          void handleChangeProjectIcon(p, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectProject(p, 'gui_creator')}
                    >
                      <Layers size={13} strokeWidth={1.75} />
                      <span>{tr(lang, 'แก้ GUI', 'Edit GUI')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectProject(p, 'music_editor')}
                    >
                      <Music size={13} strokeWidth={1.75} />
                      <span>{tr(lang, 'เพลง', 'Music')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectProject(p, 'error_checker')}
                    >
                      <ShieldAlert size={13} strokeWidth={1.75} />
                      <span>{tr(lang, 'ตรวจสอบ', 'Scan')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void window.peadded.openPath(p.dirPath)}
                      title={tr(lang, 'เปิดโฟลเดอร์โปรเจกต์', 'Open project folder')}
                    >
                      <FolderOpen size={13} strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => openDeleteModal({ kind: 'project', project: p })}
                      title={tr(lang, 'ลบโปรเจกต์', 'Delete project')}
                    >
                      <Trash2 size={13} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Installed Minecraft Addons with pack_icon thumbnails */}
      <section className="card">
        <div className="card-title-row">
          <div>
            <h2 className="card-title">
              {tr(
                lang,
                `Addon / แพ็กที่ติดตั้งใน Minecraft (${installedPacks.length})`,
                `Installed Minecraft Addons (${installedPacks.length})`,
              )}
            </h2>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {resourcePacksDir}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void window.peadded.openPath(resourcePacksDir)}
            >
              <FolderOpen size={13} strokeWidth={1.75} />
              <span>{tr(lang, 'เปิดโฟลเดอร์เกม', 'Open Game Folder')}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={loadingInstalled}
              onClick={() => void loadInstalled()}
            >
              <RefreshCw size={13} strokeWidth={1.75} className={loadingInstalled ? 'spin' : ''} />
              <span>{tr(lang, 'รีเฟรช', 'Refresh')}</span>
            </button>
          </div>
        </div>

        {installedPacks.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {tr(
              lang,
              'ไม่พบ Addon / Resource Pack ในโฟลเดอร์นี้ (สามารถตั้งค่าโฟลเดอร์ Minecraft ได้ในหน้าตั้งค่า)',
              'No addons or packs found in this folder (configure your Minecraft path in Settings).',
            )}
          </div>
        ) : (
          <div className="addon-grid">
            {installedPacks.map((pack) => (
              <div key={pack.dirPath} className="addon-card">
                <div className="pack-thumb">
                  {pack.iconDataUrl ? (
                    <img src={pack.iconDataUrl} alt={pack.name} />
                  ) : (
                    <div className="pack-thumb-fallback">
                      <Package size={20} strokeWidth={1.75} />
                    </div>
                  )}
                </div>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: 220,
                      }}
                      title={pack.name}
                    >
                      {pack.name}
                    </span>
                    <span className="tag tag-neutral">v{pack.version}</span>
                    <span className={`tag ${pack.packType === 'resource' ? 'tag-accent' : 'tag-warning'}`}>
                      {pack.packType === 'resource'
                        ? tr(lang, 'แพ็กทรัพยากร', 'Resource')
                        : tr(lang, 'แพ็กพฤติกรรม', 'Behavior')}
                    </span>
                    {pack.isNomeDesu && <span className="tag tag-success">GrangGlamTud</span>}
                  </div>
                  {pack.description && (
                    <div
                      style={{
                        fontSize: 11.5,
                        color: 'var(--text-secondary)',
                        marginTop: 3,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {pack.description}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onScanExternalDir(pack.dirPath, pack.name)}
                    >
                      <ShieldAlert size={13} strokeWidth={1.75} />
                      <span>{tr(lang, 'ตรวจ Error', 'Scan Errors')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void window.peadded.openPath(pack.dirPath)}
                      title={tr(lang, 'เปิดโฟลเดอร์ Addon', 'Open addon folder')}
                    >
                      <FolderOpen size={13} strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => openDeleteModal({ kind: 'installed_pack', pack })}
                      title={tr(lang, 'ลบ Addon ออกจาก Minecraft', 'Delete addon from Minecraft')}
                    >
                      <Trash2 size={13} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {deleteTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div className={`delete-modal-icon ${deletePermanent ? 'permanent' : ''}`}>
                {deletePermanent ? (
                  <AlertTriangle size={20} strokeWidth={1.9} />
                ) : (
                  <Trash2 size={20} strokeWidth={1.9} />
                )}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                  {tr(lang, 'ยืนยันการลบรายการนี้', 'Confirm Deletion')}
                </h3>
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                  {tr(
                    lang,
                    'เลือกว่าจะย้ายไปถังขยะ (กู้คืนได้) หรือลบถาวรออกจากเครื่องทันที',
                    'Choose whether to move to Recycle Bin (recoverable) or delete permanently.',
                  )}
                </p>
              </div>
            </div>

            <div className="delete-target-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {deleteTarget.kind === 'project'
                    ? deleteTarget.project.name
                    : deleteTarget.kind === 'mcpe_music'
                      ? deleteTarget.music.packName
                      : deleteTarget.pack.name}
                </span>
                <span className="tag tag-neutral">
                  {deleteTarget.kind === 'project'
                    ? tr(lang, 'โปรเจกต์ GUI', 'GUI Project')
                    : deleteTarget.kind === 'mcpe_music'
                      ? tr(lang, 'โปรเจกต์เพลง MCPE', 'MCPE Music')
                      : deleteTarget.pack.packType === 'resource'
                        ? tr(lang, 'Addon แพ็กทรัพยากร', 'Resource Addon')
                        : tr(lang, 'Addon แพ็กพฤติกรรม', 'Behavior Addon')}
                </span>
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                  fontFamily: 'var(--font-mono)',
                  wordBreak: 'break-all',
                  marginTop: 4,
                }}
              >
                {deleteTarget.kind === 'project'
                  ? deleteTarget.project.dirPath
                  : deleteTarget.kind === 'installed_pack'
                    ? deleteTarget.pack.dirPath
                    : deleteTarget.music.installedPath
                      ? tr(
                          lang,
                          `รวมแพ็กที่ติดตั้งในเกม: ${deleteTarget.music.installedPath}`,
                          `Includes installed pack: ${deleteTarget.music.installedPath}`,
                        )
                      : tr(
                          lang,
                          `ข้อมูลสตูดิโอเพลง (${deleteTarget.music.replacements.length} เพลง)`,
                          `Music studio pack (${deleteTarget.music.replacements.length} tracks)`,
                        )}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label className={`delete-mode-option ${!deletePermanent ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="peadded-delete-mode"
                  checked={!deletePermanent}
                  disabled={deleting}
                  onChange={() => setDeletePermanent(false)}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {tr(lang, 'ย้ายไปถังขยะ (ไม่ลบถาวร)', 'Move to Recycle Bin (Non-permanent)')}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    {deleteTarget.kind === 'installed_pack'
                      ? tr(
                          lang,
                          'ถอด Addon ออกจาก Minecraft และย้ายโฟลเดอร์ไปไว้ในถังขยะ Windows สามารถกู้คืนภายหลังได้',
                          'Removes addon from Minecraft and moves the folder to Windows Recycle Bin so you can restore it later.',
                        )
                      : tr(
                          lang,
                          'ลบออกจากรายการและย้ายโฟลเดอร์ไปไว้ในถังขยะ Windows สามารถกู้คืนภายหลังได้',
                          'Removes from the list and moves the folder to Windows Recycle Bin so you can restore it later.',
                        )}
                  </span>
                </div>
              </label>

              <label className={`delete-mode-option danger ${deletePermanent ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="peadded-delete-mode"
                  checked={deletePermanent}
                  disabled={deleting}
                  onChange={() => setDeletePermanent(true)}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {tr(lang, 'ลบถาวร (Permanent Delete)', 'Delete Permanently')}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    {tr(
                      lang,
                      'ลบโฟลเดอร์และไฟล์ทั้งหมดออกจากเครื่องทันที ไม่สามารถกู้คืนจากถังขยะได้',
                      'Permanently deletes the folder and all files immediately. Cannot be recovered from Recycle Bin.',
                    )}
                  </span>
                </div>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="btn"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                {tr(lang, 'ยกเลิก', 'Cancel')}
              </button>
              <button
                type="button"
                className={`btn ${deletePermanent ? 'btn-danger-solid' : 'btn-danger'}`}
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
              >
                {deleting ? (
                  <Loader2 size={14} strokeWidth={1.75} className="spin" />
                ) : deletePermanent ? (
                  <AlertTriangle size={14} strokeWidth={1.85} />
                ) : (
                  <Trash2 size={14} strokeWidth={1.75} />
                )}
                <span>
                  {deletePermanent
                    ? tr(lang, 'ลบถาวรทันที', 'Delete Permanently')
                    : tr(lang, 'ย้ายไปถังขยะ', 'Move to Recycle Bin')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
