import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileArchive,
  FileText,
  FolderSearch,
  Info,
  Power,
  RefreshCw,
  Terminal,
  Undo2,
  Wrench,
} from 'lucide-react';
import { tr } from '../../shared/i18n';
import type {
  AppLanguage,
  ContentLogStatus,
  ErrorSeverity,
  GameLogEntry,
  ProjectRecord,
  ScanIssue,
  ScanReport,
} from '../../shared/types';

interface ErrorCheckerModeProps {
  lang: AppLanguage;
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  externalTarget?: { path: string; label: string } | null;
  refreshToken: number;
  onSelectProject: (project: ProjectRecord) => void;
  onScanTargetReady?: (targetDir: string, label: string, isArchive: boolean) => void;
  onStateRefresh: (state: Awaited<ReturnType<typeof window.peadded.getAppState>>) => void;
  onAskAiForIssue: (issue: ScanIssue, report: ScanReport) => void;
  onAskAiForAllIssues: (issues: ScanIssue[], report: ScanReport) => void;
  onToast: (msg: string) => void;
}

export function ErrorCheckerMode({
  lang,
  projects,
  activeProject,
  externalTarget,
  refreshToken,
  onSelectProject,
  onScanTargetReady,
  onStateRefresh,
  onAskAiForIssue,
  onAskAiForAllIssues,
  onToast,
}: ErrorCheckerModeProps) {
  const [targetPath, setTargetPath] = useState<string>(activeProject?.dirPath || '');
  const [targetLabel, setTargetLabel] = useState<string>(activeProject?.name || '');
  const [report, setReport] = useState<ScanReport | null>(null);
  const [filter, setFilter] = useState<'all' | ErrorSeverity>('all');
  const [scanning, setScanning] = useState(false);
  const [fixingAll, setFixingAll] = useState(false);
  const [confirmFixOpen, setConfirmFixOpen] = useState(false);
  const [lastUndoId, setLastUndoId] = useState<string | null>(null);
  const [checkerView, setCheckerView] = useState<'pack' | 'gamelog'>('pack');
  const [contentLogStatus, setContentLogStatus] = useState<ContentLogStatus | null>(null);
  const [selectedLogPath, setSelectedLogPath] = useState<string>('');
  const [logEntries, setLogEntries] = useState<GameLogEntry[]>([]);
  const [loadingLog, setLoadingLog] = useState(false);
  const [enablingLog, setEnablingLog] = useState(false);

  const refreshContentLog = async (customFilePath?: string) => {
    setLoadingLog(true);
    try {
      const st = await window.peadded.getContentLogStatus();
      setContentLogStatus(st);
      const targetLog = customFilePath || selectedLogPath || st.latestLogPath || '';
      if (targetLog) {
        const parsed = await window.peadded.readContentLogFile(targetLog);
        if (parsed) {
          setSelectedLogPath(parsed.filePath);
          setLogEntries(parsed.entries);
        } else {
          setLogEntries(st.latestEntries);
        }
      } else {
        setLogEntries([]);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'อ่าน Content Log ไม่สำเร็จ', 'Failed to read Content Log'));
    } finally {
      setLoadingLog(false);
    }
  };

  useEffect(() => {
    void refreshContentLog();
  }, []);

  const handleEnableContentLog = async () => {
    setEnablingLog(true);
    try {
      const st = await window.peadded.enableContentLog();
      setContentLogStatus(st);
      setLogEntries(st.latestEntries);
      onToast(
        tr(
          lang,
          'เปิดบันทึก Content Log ใน options.txt แล้ว! เปิด Minecraft เข้าเกมแล้วกลับมากดรีเฟรชเพื่อดู Error จริงได้เลย',
          'Enabled Content Log in Minecraft options.txt! Launch Minecraft, reproduce the issue, then click Refresh here.',
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'เปิด Content Log ไม่สำเร็จ', 'Failed to enable Content Log'));
    } finally {
      setEnablingLog(false);
    }
  };

  const handlePickLogFile = async () => {
    const picked = await window.peadded.pickContentLogFile();
    if (!picked) return;
    await refreshContentLog(picked);
  };

  const handleAskAiForGameLog = (entry: GameLogEntry) => {
    const synthReport: ScanReport = report || {
      targetPath: activeProject?.dirPath || '',
      targetLabel: activeProject?.name || 'Minecraft ContentLog',
      scannedFiles: 0,
      scannedAt: Date.now(),
      isArchive: !activeProject,
      issues: [],
    };
    const synthIssue: ScanIssue = {
      id: entry.id,
      ruleId: `gamelog-${entry.subsystem}`,
      severity: entry.severity,
      file: entry.guessedFile || 'ui/start_screen.json',
      line: 1,
      title: `[Minecraft ${entry.subsystem.toUpperCase()}] ${entry.message.slice(0, 120)}`,
      explanation: `${tr(lang, 'Error จริงจาก ContentLog ในเกม Minecraft Bedrock', 'Real in-game error from Minecraft Bedrock ContentLog')}${entry.guessedControl ? ` (${entry.guessedControl})` : ''}: ${entry.message}`,
      steps: [entry.rawLine],
      snippet: entry.rawLine,
      autoFixable: false,
    };
    onAskAiForIssue(synthIssue, synthReport);
  };

  const runScan = async (pathToScan: string, label?: string) => {
    if (!pathToScan) return;
    setScanning(true);
    try {
      const res = await window.peadded.scanTarget(pathToScan, label);
      setReport(res);
      setTargetPath(pathToScan);
      setTargetLabel(res.targetLabel);
      onScanTargetReady?.(pathToScan, res.targetLabel, res.isArchive);
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'สแกนไม่สำเร็จ', 'Scan failed'));
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (externalTarget && externalTarget.path !== targetPath) {
      void runScan(externalTarget.path, externalTarget.label);
      setLastUndoId(null);
      return;
    }
    if (!externalTarget && activeProject && activeProject.dirPath !== targetPath) {
      void runScan(activeProject.dirPath, activeProject.name);
      setLastUndoId(null);
    }
  }, [activeProject?.id, externalTarget?.path]);

  // Re-scan active target when switching app language so issue messages update immediately
  useEffect(() => {
    if (targetPath && report) {
      void runScan(targetPath, targetLabel);
    }
  }, [lang]);

  // Auto-rescan when AI Agent applies or undoes file edits
  useEffect(() => {
    if (refreshToken > 0 && targetPath) {
      void runScan(targetPath, targetLabel);
    }
  }, [refreshToken]);

  const handlePickExternal = async (kind: 'folder' | 'mcpack') => {
    const picked = await window.peadded.pickScanTarget(kind);
    if (!picked) return;
    setLastUndoId(null);
    await runScan(picked);
  };

  const issues = report?.issues || [];
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  const visibleIssues = filter === 'all' ? issues : issues.filter((i) => i.severity === filter);
  const fixTargets = visibleIssues.length > 0 ? visibleIssues : issues;
  const fixCount = fixTargets.length;
  const localAutoFixable = fixTargets.filter((i) => i.autoFixable);
  const aiFixable = fixTargets.filter((i) => !i.autoFixable);

  const handleRunFixAll = async (includeAi: boolean) => {
    if (!report) return;
    setConfirmFixOpen(false);

    if (report.isArchive) {
      if (includeAi && fixTargets.length > 0) {
        onAskAiForAllIssues(fixTargets, report);
      }
      return;
    }

    setFixingAll(true);
    try {
      let latestReport = report;
      let appliedLocal = 0;

      if (localAutoFixable.length > 0) {
        const res = await window.peadded.applyAutoFixes(
          report.targetPath,
          localAutoFixable.map((i) => i.id),
        );
        latestReport = res.report;
        setReport(res.report);
        onStateRefresh(res.state);
        appliedLocal = res.fixResult.appliedCount;
        if (res.fixResult.undoId) {
          setLastUndoId(res.fixResult.undoId);
        }
      }

      if (includeAi) {
        const remainingTargets =
          filter === 'all'
            ? latestReport.issues
            : latestReport.issues.filter((i) => i.severity === filter);
        const remainingForAi = remainingTargets.length > 0 ? remainingTargets : latestReport.issues;

        if (remainingForAi.length > 0) {
          onToast(
            appliedLocal > 0
              ? tr(
                  lang,
                  `แก้อัตโนมัติแล้ว ${appliedLocal} รายการ — กำลังส่งอีก ${remainingForAi.length} รายการให้ AI Agent ช่วยแก้`,
                  `Auto-fixed ${appliedLocal} issue(s) — sending ${remainingForAi.length} remaining to AI Agent`,
                )
              : tr(
                  lang,
                  `กำลังส่ง ${remainingForAi.length} รายการให้ AI Agent เตรียมแผนแก้ไขไฟล์...`,
                  `Sending ${remainingForAi.length} issue(s) to AI Agent for file fixes...`,
                ),
          );
          onAskAiForAllIssues(remainingForAi, latestReport);
        } else {
          onToast(
            tr(
              lang,
              `แก้ปัญหาครบทั้งหมดแล้ว (${appliedLocal} รายการ)`,
              `Fixed all ${appliedLocal} issue(s)`,
            ),
          );
        }
      } else {
        onToast(
          appliedLocal > 0
            ? tr(
                lang,
                `แก้ไขอัตโนมัติแล้ว ${appliedLocal} รายการ`,
                `Auto-fixed ${appliedLocal} issue(s)`,
              )
            : tr(lang, 'ไม่มีรายการที่แก้ไขอัตโนมัติได้', 'No auto-fixable issues'),
        );
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'แก้ไขไม่สำเร็จ', 'Fix failed'));
    } finally {
      setFixingAll(false);
    }
  };

  const handleUndo = async () => {
    if (!lastUndoId || !report) return;
    try {
      const res = await window.peadded.undoAutoFixes(lastUndoId, report.targetPath);
      setReport(res.report);
      onStateRefresh(res.state);
      setLastUndoId(null);
      onToast(
        tr(
          lang,
          `ย้อนกลับไฟล์เดิมแล้ว ${res.restoredCount} ไฟล์`,
          `Restored ${res.restoredCount} files from backup`,
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr(lang, 'ย้อนกลับไม่สำเร็จ', 'Undo failed'));
    }
  };

  const severityMeta = (sev: ErrorSeverity) => {
    if (sev === 'error') {
      return {
        label: 'Error',
        tagClass: 'tag-error',
        icon: <AlertCircle size={13} strokeWidth={1.75} />,
      };
    }
    if (sev === 'warning') {
      return {
        label: tr(lang, 'คำเตือน', 'Warning'),
        tagClass: 'tag-warning',
        icon: <AlertTriangle size={13} strokeWidth={1.75} />,
      };
    }
    return {
      label: tr(lang, 'ข้อมูล', 'Info'),
      tagClass: 'tag-accent',
      icon: <Info size={13} strokeWidth={1.75} />,
    };
  };

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">{tr(lang, 'ตรวจเช็ค Error', 'Error Checker')}</h1>
          <p className="page-sub">
            {tr(
              lang,
              'ตรวจเชิงลึกเทียบไฟล์ Vanilla จริงของเกม (ตรวจชื่อ control, @อ้างอิง, binding, ฟอนต์, animation) พร้อมดึง ContentLog จริงจากเกม Minecraft',
              'Deep Bedrock runtime validation against real Vanilla UI definitions + live Minecraft ContentLog reader.',
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <div className="segmented-tabs" style={{ width: 'auto' }}>
            <button
              type="button"
              className={`segmented-tab ${checkerView === 'pack' ? 'active' : ''}`}
              style={{ padding: '0 12px' }}
              onClick={() => setCheckerView('pack')}
            >
              <FolderSearch size={14} strokeWidth={1.75} />
              <span>
                {tr(lang, 'สแกนแพ็ก', 'Pack Scan')}
                {report ? ` (${issues.length})` : ''}
              </span>
            </button>
            <button
              type="button"
              className={`segmented-tab ${checkerView === 'gamelog' ? 'active' : ''}`}
              style={{ padding: '0 12px' }}
              onClick={() => {
                setCheckerView('gamelog');
                void refreshContentLog();
              }}
            >
              <Terminal size={14} strokeWidth={1.75} />
              <span>
                {tr(lang, 'Error จริงจากเกม', 'In-Game ContentLog')}
                {logEntries.length > 0 ? ` (${logEntries.length})` : ''}
              </span>
            </button>
          </div>
          {checkerView === 'pack' && (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => void handlePickExternal('folder')}
              >
                <FolderSearch size={15} strokeWidth={1.75} />
                <span>{tr(lang, 'เลือกโฟลเดอร์', 'Scan Folder')}</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void handlePickExternal('mcpack')}
              >
                <FileArchive size={15} strokeWidth={1.75} />
                <span>{tr(lang, 'เลือกไฟล์ .mcpack', 'Scan .mcpack')}</span>
              </button>
              {targetPath && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={scanning}
                  onClick={() => void runScan(targetPath, targetLabel)}
                >
                  <RefreshCw size={15} strokeWidth={1.75} className={scanning ? 'spin' : ''} />
                  <span>{tr(lang, 'ตรวจสอบ', 'Scan')}</span>
                </button>
              )}
            </>
          )}
          {checkerView === 'gamelog' && (
            <>
              <button type="button" className="btn" onClick={() => void handlePickLogFile()}>
                <FileText size={15} strokeWidth={1.75} />
                <span>{tr(lang, 'เลือกไฟล์ Log เอง', 'Browse Log File')}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={loadingLog}
                onClick={() => void refreshContentLog()}
              >
                <RefreshCw size={15} strokeWidth={1.75} className={loadingLog ? 'spin' : ''} />
                <span>{tr(lang, 'ดึง Log ล่าสุด', 'Refresh Log')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {checkerView === 'gamelog' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>
                    {tr(lang, 'ตัวดึง Error จริงจากเกม Minecraft Bedrock (Content Log)', 'Minecraft Bedrock Live Content Log Inspector')}
                  </span>
                  {contentLogStatus?.contentLogFileEnabled ? (
                    <span className="tag tag-success">
                      <CheckCircle2 size={12} strokeWidth={2} />
                      <span>{tr(lang, 'เปิดเก็บไฟล์ Log ในเกมแล้ว', 'Content Log File: ON')}</span>
                    </span>
                  ) : (
                    <span className="tag tag-warning">
                      <AlertTriangle size={12} strokeWidth={2} />
                      <span>{tr(lang, 'เกมยังปิดการเก็บไฟล์ Log อยู่', 'Content Log File: OFF')}</span>
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {contentLogStatus?.contentLogFileEnabled
                    ? tr(
                        lang,
                        'เมื่อเปิดเกม Minecraft และเปิดใช้แพ็ก ระบบเกมจะเขียนสาเหตุ Error ทุกบรรทัดลงไฟล์ ContentLog__*.txt แล้วกด "ดึง Log ล่าสุด" เพื่อดูตรงจุดทันที',
                        'Whenever you load a pack in Minecraft, exact runtime errors are written to ContentLog__*.txt. Click "Refresh Log" after testing in-game.',
                      )
                    : tr(
                        lang,
                        'ปกติ Minecraft ปิดการบันทึก Error ไว้ กดปุ่ม "เปิดบันทึก Log ในเกม" ด้านขวา (จะแก้ options.txt ให้อัตโนมัติพร้อมสำรองไฟล์) แล้วลองเข้าเกมใหม่เพื่อดู Error จริงทีละบรรทัด!',
                        'Minecraft disables log saving by default. Click "Enable In-Game Content Log" (safely updates options.txt with backup), then launch Minecraft to capture exact in-game pack errors.',
                      )}
                </div>
              </div>

              {!contentLogStatus?.contentLogFileEnabled && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={enablingLog || !contentLogStatus?.optionsPath}
                  onClick={() => void handleEnableContentLog()}
                >
                  <Power size={15} strokeWidth={1.75} />
                  <span>{tr(lang, 'เปิดบันทึก Log ในเกม (1 คลิก)', 'Enable In-Game Content Log')}</span>
                </button>
              )}
            </div>

            {contentLogStatus && contentLogStatus.logFiles.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {tr(lang, 'ไฟล์ Log ที่พบในเครื่อง:', 'Detected Game Logs:')}
                </span>
                <select
                  className="select"
                  style={{ maxWidth: 420, height: 32, fontSize: 12 }}
                  value={selectedLogPath}
                  onChange={(e) => void refreshContentLog(e.target.value)}
                >
                  {contentLogStatus.logFiles.map((lf) => (
                    <option key={lf.path} value={lf.path}>
                      {lf.name} ({new Date(lf.mtimeMs).toLocaleString()})
                    </option>
                  ))}
                </select>
                {selectedLogPath && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void window.peadded.openPath(selectedLogPath)}
                  >
                    {tr(lang, 'เปิดไฟล์ Log', 'Open File')}
                  </button>
                )}
              </div>
            )}
          </div>

          {logEntries.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <Terminal size={24} strokeWidth={1.75} />
                <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {contentLogStatus?.logFiles.length
                    ? tr(lang, 'ไม่พบ Error ในไฟล์ Log ล่าสุดของเกม!', 'No errors found in the latest game log!')
                    : tr(lang, 'ยังไม่พบไฟล์ ContentLog ของ Minecraft Bedrock', 'No Minecraft ContentLog files captured yet')}
                </div>
                <div style={{ fontSize: 12.5, maxWidth: 520, textAlign: 'center' }}>
                  {tr(
                    lang,
                    'ขั้นตอน: 1) กด "เปิดบันทึก Log ในเกม" ด้านบน  2) เปิด Minecraft แล้วใส่แพ็ก/เข้าโลกที่มี Error  3) กลับมากด "ดึง Log ล่าสุด" เพื่อดูไฟล์และบรรทัดที่เกมฟ้องจริง',
                    'Steps: 1) Click "Enable In-Game Content Log" above  2) Open Minecraft & load your pack  3) Come back and click "Refresh Log" to see exact file & control errors.',
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="issue-list">
              {logEntries.map((entry) => {
                const meta = severityMeta(entry.severity);
                return (
                  <article key={entry.id} className={`issue-card ${entry.severity}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className={`tag ${meta.tagClass}`}>
                          {meta.icon}
                          {meta.label}
                        </span>
                        <span className="tag tag-neutral" style={{ fontFamily: 'var(--font-mono)' }}>
                          [{entry.subsystem.toUpperCase()}]
                        </span>
                        {entry.guessedFile && (
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent)' }}>
                            {entry.guessedFile}
                          </span>
                        )}
                        {entry.guessedControl && (
                          <span className="tag tag-accent" style={{ fontFamily: 'var(--font-mono)' }}>
                            {entry.guessedControl}
                          </span>
                        )}
                        {entry.timestamp && (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {entry.timestamp}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleAskAiForGameLog(entry)}
                      >
                        <Bot size={14} strokeWidth={1.75} />
                        <span>{tr(lang, 'ให้ AI ช่วยแก้ Error นี้', 'Fix with AI Agent')}</span>
                      </button>
                    </div>

                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{entry.message}</div>
                    <pre className="code-snippet">{entry.rawLine}</pre>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>

      <div
        className="card-compact"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {projects.length > 0 && (
            <select
              className="select"
              style={{ width: 230 }}
              value={projects.find((p) => p.dirPath === targetPath)?.id || ''}
              onChange={(e) => {
                const found = projects.find((p) => p.id === e.target.value);
                if (found) {
                  onSelectProject(found);
                  setLastUndoId(null);
                  void runScan(found.dirPath, found.name);
                }
              }}
            >
              <option value="">
                {tr(lang, 'เลือกจากโปรเจกต์ในแอป...', 'Choose a project...')}
              </option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {report && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : ''}`}
                onClick={() => setFilter('all')}
              >
                {tr(lang, `ทั้งหมด (${issues.length})`, `All (${issues.length})`)}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${filter === 'error' ? 'btn-primary' : ''}`}
                onClick={() => setFilter('error')}
              >
                Error ({errorCount})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${filter === 'warning' ? 'btn-primary' : ''}`}
                onClick={() => setFilter('warning')}
              >
                {tr(lang, `คำเตือน (${warningCount})`, `Warning (${warningCount})`)}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${filter === 'info' ? 'btn-primary' : ''}`}
                onClick={() => setFilter('info')}
              >
                {tr(lang, `ข้อมูล (${infoCount})`, `Info (${infoCount})`)}
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {lastUndoId && (
            <button type="button" className="btn btn-sm" onClick={() => void handleUndo()}>
              <Undo2 size={14} strokeWidth={1.75} />
              <span>Undo</span>
            </button>
          )}
          {report && fixCount > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={fixingAll}
              onClick={() => setConfirmFixOpen(true)}
              title={tr(
                lang,
                `แก้ปัญหาทั้งหมด ${fixCount} รายการ`,
                `Fix all ${fixCount} detected issues`,
              )}
            >
              <Wrench size={14} strokeWidth={1.75} />
              <span>{`Fix ${fixCount} all`}</span>
            </button>
          )}
        </div>
      </div>

      {!report ? (
        <div className="card">
          <div className="empty-state">
            <FolderSearch size={24} strokeWidth={1.75} />
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
              {tr(
                lang,
                'เลือกโปรเจกต์ โฟลเดอร์ หรือไฟล์ .mcpack เพื่อเริ่มสแกน',
                'Choose a project, folder, or .mcpack file to start scanning',
              )}
            </div>
            <div style={{ fontSize: 13 }}>
              {tr(
                lang,
                'ตรวจ manifest.json, _ui_defs.json, nomedesu_config, ไฟล์เพลง .ogg และพาธรูปที่หายไป',
                'Checks manifest.json, _ui_defs.json, nomedesu_config, .ogg audio, and missing textures.',
              )}
            </div>
          </div>
        </div>
      ) : visibleIssues.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <CheckCircle2 size={26} strokeWidth={1.75} color="var(--status-success)" />
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
              {issues.length === 0
                ? tr(lang, `ไม่พบปัญหาใน "${report.targetLabel}"`, `No issues found in "${report.targetLabel}"`)
                : tr(lang, 'ไม่มีรายการในระดับความรุนแรงที่เลือก', 'No items in this severity filter')}
            </div>
            <div style={{ fontSize: 12.5 }}>
              {tr(
                lang,
                `ตรวจสอบแล้วทั้งหมด ${report.scannedFiles} ไฟล์ พร้อมใช้งานใน Minecraft Bedrock`,
                `Scanned ${report.scannedFiles} files — ready for Minecraft Bedrock.`,
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="issue-list">
          {visibleIssues.map((issue) => {
            const meta = severityMeta(issue.severity);
            return (
              <article key={issue.id} className={`issue-card ${issue.severity}`}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`tag ${meta.tagClass}`}>
                      {meta.icon}
                      {meta.label}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {issue.file}:{issue.line}
                    </span>
                    {issue.autoFixable ? (
                      <span className="tag tag-neutral">
                        {tr(lang, 'แก้อัตโนมัติได้', 'Auto-fixable')}
                      </span>
                    ) : (
                      <span className="tag tag-accent">
                        {tr(lang, 'แก้ด้วย AI Agent', 'AI Agent Fix')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onAskAiForIssue(issue, report)}
                  >
                    <Bot size={14} strokeWidth={1.75} />
                    <span>{tr(lang, 'ให้ AI ช่วยแก้ไฟล์', 'Fix with AI Agent')}</span>
                  </button>
                </div>

                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 600 }}>{issue.title}</h3>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {issue.explanation}
                  </p>
                </div>

                {issue.snippet && <pre className="code-snippet">{issue.snippet}</pre>}

                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                    {tr(lang, 'วิธีแก้ไขทีละขั้นตอน', 'Step-by-step fix')}
                  </div>
                  <ol className="issue-steps">
                    {issue.steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {confirmFixOpen && report && (
        <div className="modal-backdrop" onClick={() => setConfirmFixOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>
              {tr(
                lang,
                `ยืนยัน Fix ${fixCount} all`,
                `Confirm Fix ${fixCount} all`,
              )}
            </h2>

            {report.isArchive ? (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {tr(
                  lang,
                  'ไฟล์ .mcpack เป็นไฟล์บีบอัด ไม่สามารถเขียนทับโดยตรงได้ กรุณานำเข้าเป็นโปรเจกต์ในหน้า "โปรเจกต์" ก่อน หรือส่งรายการทั้งหมดให้ AI Agent วิเคราะห์แนวทางแก้ได้ทันที',
                  '.mcpack archives are read-only. Import the pack in Projects to edit files directly, or send all issues to AI Agent for analysis.',
                )}
              </p>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {localAutoFixable.length > 0 && aiFixable.length > 0
                  ? tr(
                      lang,
                      `แก้อัตโนมัติทันทีได้ ${localAutoFixable.length} รายการ (สำรองไฟล์พร้อม Undo) และส่งอีก ${aiFixable.length} รายการให้ AI Agent เตรียมแก้ไฟล์พร้อมถามยืนยันก่อนเขียนจริง`,
                      `${localAutoFixable.length} issue(s) will be auto-fixed immediately (with Undo backup), and ${aiFixable.length} remaining issue(s) will be sent to AI Agent to prepare file edits with your confirmation.`,
                    )
                  : localAutoFixable.length > 0
                    ? tr(
                        lang,
                        'ระบบจะสำรองไฟล์เดิมไว้ก่อนแก้ไขทั้งชุด หากต้องการย้อนกลับสามารถกดปุ่ม Undo ได้ทันที',
                        'Original files will be backed up before applying all fixes. Click Undo anytime to revert.',
                      )
                    : tr(
                        lang,
                        `ทั้ง ${aiFixable.length} รายการต้องอาศัยการวิเคราะห์โค้ด ระบบจะส่งไฟล์ที่เกี่ยวข้องให้ AI Agent เตรียมแผนแก้ไขและถามยืนยันก่อนเขียนไฟล์จริงทุกครั้ง`,
                        `These ${aiFixable.length} issue(s) require code-level edits. AI Agent will inspect the files, prepare exact edits, and ask for your confirmation before writing.`,
                      )}
              </p>
            )}

            <ul className="issue-steps" style={{ maxHeight: 220, overflowY: 'auto' }}>
              {fixTargets.map((item) => (
                <li key={item.id}>
                  <strong>{item.file}</strong> — {item.fixDescription || item.title}{' '}
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    [{item.autoFixable ? 'Auto-fix' : 'AI Agent'}]
                  </span>
                </li>
              ))}
            </ul>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={() => setConfirmFixOpen(false)}>
                {tr(lang, 'ยกเลิก', 'Cancel')}
              </button>

              {report.isArchive ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleRunFixAll(true)}
                >
                  <Bot size={14} strokeWidth={1.75} />
                  <span>{tr(lang, 'ให้ AI วิเคราะห์ทั้งหมด', 'Analyze All with AI')}</span>
                </button>
              ) : (
                <>
                  {localAutoFixable.length > 0 && aiFixable.length > 0 && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void handleRunFixAll(false)}
                    >
                      {tr(
                        lang,
                        `แก้อัตโนมัติเฉพาะ ${localAutoFixable.length} รายการ`,
                        `Auto-Fix Only (${localAutoFixable.length})`,
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void handleRunFixAll(aiFixable.length > 0)}
                  >
                    <Wrench size={14} strokeWidth={1.75} />
                    <span>
                      {aiFixable.length > 0 && localAutoFixable.length > 0
                        ? `Fix ${fixCount} all (Auto + AI)`
                        : aiFixable.length > 0
                          ? `Fix ${fixCount} all (AI Agent)`
                          : `Fix ${fixCount} all`}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
