import { useEffect, useState } from 'react';
import {
  Disc3,
  FolderKanban,
  FolderOpen,
  ImagePlus,
  Layers,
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
  onToast,
}: ProjectsModeProps) {
  const [installedPacks, setInstalledPacks] = useState<InstalledPackEntry[]>([]);
  const [mcpeMusic, setMcpeMusic] = useState<McpeMusicState | null>(null);
  const [loadingInstalled, setLoadingInstalled] = useState(false);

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

  const handleDelete = async (project: ProjectRecord) => {
    const state = await window.peadded.deleteProject(project.id);
    onStateRefresh(state);
    onToast(tr(lang, `ลบโปรเจกต์ "${project.name}" แล้ว`, `Deleted project "${project.name}"`));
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

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">{tr(lang, 'คลัง & โปรเจกต์', 'Assets / Projects')}</h1>
          <p className="page-sub">
            {tr(
              lang,
              'จัดการโปรเจกต์ GUI และเพลง พร้อมตั้งรูปหน้าปกของแต่ละโปรเจกต์ และดูรูป Addon ทั้งหมดใน Minecraft',
              'Manage GUI & Music projects with custom cover images, and browse installed Minecraft addons with icons.',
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
              `โปรเจกต์ใน PEADDED (${projects.length + (mcpeMusic ? 1 : 0)})`,
              `PEADDED Projects (${projects.length + (mcpeMusic ? 1 : 0)})`,
            )}
          </h2>
        </div>

        <div className="activity-list">
          {/* MCPE Music Studio Project Row */}
          {mcpeMusic && (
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
                  'กด "สร้าง GUI ใหม่" เพื่อเริ่มสร้างแพ็กสไตล์ NomeDesu_UI หรือนำเข้าไฟล์ .mcpack ที่มีอยู่',
                  'Click "New GUI Project" to build a NomeDesu_UI pack or import an existing .mcpack.',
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
                      onClick={() => void handleDelete(p)}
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
            {installedPacks.slice(0, 30).map((pack) => (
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
                    {pack.isNomeDesu && <span className="tag tag-success">NomeDesu_UI</span>}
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
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
