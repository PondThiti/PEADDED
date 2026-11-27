import { useEffect, useState } from 'react';
import { Globe, LogIn } from 'lucide-react';
import { tr } from '../shared/i18n';
import type {
  AIProviderConfigPatch,
  AIProviderId,
  AIStatus,
  AppLanguage,
  AppSettings,
  AppStateSnapshot,
  ChatAttachment,
  ChatMessage,
  ModeId,
  ScanIssue,
  ScanReport,
} from '../shared/types';
import { Sidebar } from '../ui/Sidebar';
import { TopBar } from '../ui/TopBar';
import { AiChatPanel } from '../ui/AiChatPanel';
import { DashboardMode } from '../modes/dashboard/DashboardMode';
import { GuiCreatorMode } from '../modes/gui_creator/GuiCreatorMode';
import { MusicEditorMode } from '../modes/music_editor/MusicEditorMode';
import { McpeMusicMode } from '../modes/mcpe_music/McpeMusicMode';
import { ErrorCheckerMode } from '../modes/error_checker/ErrorCheckerMode';
import { AiAgentMode } from '../modes/ai_agent/AiAgentMode';
import { ProjectsMode } from '../modes/projects/ProjectsMode';
import { SettingsMode } from '../modes/settings/SettingsMode';

export function App() {
  const [appState, setAppState] = useState<AppStateSnapshot | null>(null);
  const [activeMode, setActiveMode] = useState<ModeId>('dashboard');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [externalScanTarget, setExternalScanTarget] = useState<{
    path: string;
    label: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [aiPanelOpen, setAiPanelOpen] = useState(false);

  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiSending, setAiSending] = useState(false);
  const [applyingEditMsgId, setApplyingEditMsgId] = useState<string | null>(null);
  const [aiWorkspaceOverride, setAiWorkspaceOverride] = useState<{
    dir: string;
    label: string;
  } | null>(null);
  const [errorCheckerRefreshToken, setErrorCheckerRefreshToken] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [draft, setDraft] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [signInName, setSignInName] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    void (async () => {
      const state = await window.peadded.getAppState();
      setAppState(state);
      setSignInName(state.settings.profile.name);
      if (state.projects[0]) setActiveProjectId(state.projects[0].id);
      const st = await window.peadded.aiCheckStatus(state.settings.ai.activeProvider);
      setAiStatus(st);
    })();
  }, []);

  useEffect(() => {
    const theme = appState?.settings.theme || 'dark';
    document.documentElement.setAttribute('data-theme', theme);
  }, [appState?.settings.theme]);

  useEffect(() => {
    const lang: AppLanguage = appState?.settings.language || 'th';
    document.documentElement.lang = lang;
  }, [appState?.settings.language]);

  useEffect(() => {
    return window.peadded.onExternalFiles((files) => {
      if (files.length === 0) return;
      void (async () => {
        const res = await window.peadded.installMcpackFile(files[0]);
        setAppState(res.state);
        if (res.installedPath) {
          const curLang = res.state.settings.language || 'th';
          showToast(
            tr(
              curLang,
              `ติดตั้ง "${res.packName || 'แพ็ก'}" แล้ว`,
              `Installed "${res.packName || 'pack'}"`,
            ),
          );
          setActiveMode('projects');
        }
      })();
    });
  }, []);

  if (!appState) {
    return (
      <div className="signin-screen">
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Loading PEADDED v0.3.9...</div>
      </div>
    );
  }

  const { settings, projects, stats, activities, notifications, profiles, resourcePacksDir, version } =
    appState;
  const lang: AppLanguage = settings.language || 'th';
  const selectedProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId) || null
    : null;
  const activeProject = selectedProject || projects[0] || null;
  const totalErrors = projects.reduce((sum, p) => sum + p.lastErrorCount, 0);
  const effectiveAiTargetDir = aiWorkspaceOverride?.dir || activeProject?.dirPath || null;
  const effectiveAiTargetLabel = aiWorkspaceOverride?.label || activeProject?.name || null;

  const handleUpdateSettings = async (patch: Partial<Omit<AppSettings, 'ai'>>) => {
    const next = await window.peadded.updateSettings(patch);
    setAppState(next);
    if (patch.language) {
      const st = await window.peadded.aiCheckStatus(next.settings.ai.activeProvider);
      setAiStatus(st);
    }
  };

  const handleToggleLanguage = () => {
    const nextLang: AppLanguage = lang === 'th' ? 'en' : 'th';
    void handleUpdateSettings({ language: nextLang }).then(() => {
      showToast(nextLang === 'en' ? 'Switched language to English' : 'เปลี่ยนภาษาเป็นภาษาไทยแล้ว');
    });
  };

  const handleUpdateAIConfig = async (patch: AIProviderConfigPatch) => {
    const next = await window.peadded.updateAIConfig(patch);
    setAppState(next);
    const st = await window.peadded.aiCheckStatus(next.settings.ai.activeProvider);
    setAiStatus(st);
  };

  const handleTestAI = async (provider: AIProviderId) => {
    setAiTesting(true);
    try {
      const st = await window.peadded.aiTestConnection(provider);
      setAiStatus(st);
      showToast(
        st.connected
          ? tr(
              lang,
              `เชื่อมต่อ ${provider === 'antigravity' ? 'Antigravity' : 'API'} สำเร็จ`,
              `Connected to ${provider === 'antigravity' ? 'Antigravity' : 'API'}`,
            )
          : st.statusText,
      );
    } finally {
      setAiTesting(false);
    }
  };

  const handlePickAttachments = async () => {
    const picked = await window.peadded.pickChatAttachments();
    if (picked.length > 0) {
      setAttachments((prev) => [...prev, ...picked]);
    }
  };

  const handlePickAiTargetFolder = async () => {
    const picked = await window.peadded.aiPickTargetFolder();
    if (!picked) return;
    const baseName = picked.split(/[\\/]/).filter(Boolean).pop() || picked;
    setAiWorkspaceOverride({ dir: picked, label: baseName });
    showToast(
      tr(
        lang,
        `เลือกโฟลเดอร์ให้ AI Agent แล้ว: ${baseName}`,
        `AI Agent workspace set to: ${baseName}`,
      ),
    );
  };

  const buildContextSummary = (): string => {
    const lines = [tr(lang, `โหมดที่เปิดอยู่: ${activeMode}`, `Active mode: ${activeMode}`)];
    if (activeProject) {
      lines.push(
        tr(
          lang,
          `โปรเจกต์ปัจจุบัน: ${activeProject.name} (bg=${activeProject.guiConfig.bgMediaType || activeProject.guiConfig.animePreset}, greenScreen=${Boolean(activeProject.guiConfig.customAnimEnabled)}, tracks=${activeProject.tracks.length}, errors=${activeProject.lastErrorCount})`,
          `Active project: ${activeProject.name} (bg=${activeProject.guiConfig.bgMediaType || activeProject.guiConfig.animePreset}, greenScreen=${Boolean(activeProject.guiConfig.customAnimEnabled)}, tracks=${activeProject.tracks.length}, errors=${activeProject.lastErrorCount})`,
        ),
      );
    }
    return lines.join('\n');
  };

  const handleSendChat = async (
    overridePrompt?: string,
    options?: { targetDir?: string; targetLabel?: string; focusFiles?: string[] },
  ) => {
    const text = (overridePrompt ?? draft).trim();
    if (!text && attachments.length === 0) return;

    const provider = settings.ai.activeProvider;
    const currentAttachments = overridePrompt ? [] : attachments;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text || tr(lang, 'ช่วยตรวจไฟล์ที่แนบมา', 'Please analyze the attached file(s).'),
      timestamp: Date.now(),
      attachments: currentAttachments,
    };

    const nextHistory = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overridePrompt) {
      setDraft('');
      setAttachments([]);
    }

    const sendTargetDir = options?.targetDir ?? effectiveAiTargetDir ?? undefined;
    const sendTargetLabel = options?.targetLabel ?? effectiveAiTargetLabel ?? undefined;

    setAiSending(true);
    try {
      const { response, state } = await window.peadded.aiSendMessage({
        provider,
        prompt: userMsg.content,
        history: nextHistory,
        attachments: currentAttachments,
        contextSummary: buildContextSummary(),
        targetDir: sendTargetDir,
        targetLabel: sendTargetLabel,
        focusFiles: options?.focusFiles,
      });
      setAppState(state);

      const fallbackNote = tr(
        lang,
        'คุณยังใช้งานโหมดอื่นในแอปต่อได้ตามปกติ',
        'You can continue using all other modes normally.',
      );
      const hasEdits = Boolean(response.proposedEdits && response.proposedEdits.length > 0);
      const replyMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        provider,
        modelUsed: response.modelUsed,
        effortUsed: response.effortUsed,
        content: response.ok
          ? response.content
          : `${response.error || tr(lang, 'ไม่สามารถเชื่อมต่อ AI ได้', 'Unable to connect to AI')}\n\n${fallbackNote}`,
        timestamp: Date.now(),
        isError: !response.ok,
        editTargetDir: response.editTargetDir,
        editTargetLabel: response.editTargetLabel,
        proposedEdits: response.proposedEdits,
        editStatus: hasEdits ? 'pending' : undefined,
        inspectedFiles: response.inspectedFiles,
      };
      setMessages((prev) => [...prev, replyMsg]);
      if (!response.ok && response.error) {
        const firstLine = response.error.split('\n')[0];
        setAiStatus((prev) => ({
          provider,
          connected: false,
          statusText: firstLine.slice(0, 48),
          detail: response.error,
          models: prev?.provider === provider ? prev.models : undefined,
        }));
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          provider,
          content: tr(
            lang,
            `เชื่อมต่อ AI ไม่ได้: ${errMsg}\nคุณยังใช้งานโหมดอื่นในแอปต่อได้ตามปกติ`,
            `AI connection failed: ${errMsg}\nYou can continue using all other modes normally.`,
          ),
          timestamp: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      setAiSending(false);
    }
  };

  const handleApplyAiEdits = async (messageId: string, selectedEditIds: string[]) => {
    const targetMsg = messages.find((m) => m.id === messageId);
    if (!targetMsg || !targetMsg.editTargetDir || !targetMsg.proposedEdits) return;
    const chosen = targetMsg.proposedEdits.filter((e) => selectedEditIds.includes(e.id));
    if (chosen.length === 0) return;

    setApplyingEditMsgId(messageId);
    try {
      const { result, state } = await window.peadded.aiApplyFileEdits(
        targetMsg.editTargetDir,
        chosen.map((e) => ({ relPath: e.relPath, action: e.action, content: e.content })),
      );
      setAppState(state);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                editStatus: result.appliedCount > 0 ? 'applied' : m.editStatus,
                editUndoId: result.undoId,
                editAppliedFiles: result.changedFiles,
              }
            : m,
        ),
      );
      if (result.appliedCount > 0) {
        setErrorCheckerRefreshToken((n) => n + 1);
        showToast(
          tr(
            lang,
            `AI แก้ไขไฟล์เรียบร้อยแล้ว ${result.appliedCount} ไฟล์`,
            `AI applied changes to ${result.appliedCount} file(s)`,
          ),
        );
      } else {
        showToast(tr(lang, 'ไม่สามารถเขียนไฟล์ได้ (ตรวจพาธโฟลเดอร์)', 'Could not write files'));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr(lang, 'แก้ไขไฟล์ไม่สำเร็จ', 'Failed to apply edits'));
    } finally {
      setApplyingEditMsgId(null);
    }
  };

  const handleDeclineAiEdits = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, editStatus: 'declined' } : m)),
    );
    showToast(tr(lang, 'ยกเลิกการแก้ไขไฟล์แล้ว', 'File edits canceled'));
  };

  const handleUndoAiEdits = async (messageId: string) => {
    const targetMsg = messages.find((m) => m.id === messageId);
    if (!targetMsg || !targetMsg.editUndoId || !targetMsg.editTargetDir) return;

    setApplyingEditMsgId(messageId);
    try {
      const { restoredCount, state } = await window.peadded.aiUndoFileEdits(
        targetMsg.editUndoId,
        targetMsg.editTargetDir,
      );
      setAppState(state);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, editStatus: 'undone', editUndoId: null } : m,
        ),
      );
      setErrorCheckerRefreshToken((n) => n + 1);
      showToast(
        tr(
          lang,
          `ย้อนกลับไฟล์เดิมแล้ว ${restoredCount} ไฟล์`,
          `Reverted ${restoredCount} file(s) from backup`,
        ),
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : tr(lang, 'ย้อนกลับไม่สำเร็จ', 'Undo failed'));
    } finally {
      setApplyingEditMsgId(null);
    }
  };

  const handleAskAiForIssue = (issue: ScanIssue, report: ScanReport) => {
    if (activeMode !== 'ai_agent') {
      setAiPanelOpen(true);
    }
    if (!report.isArchive) {
      setAiWorkspaceOverride({ dir: report.targetPath, label: report.targetLabel });
    }
    const prompt = [
      tr(lang, `ช่วยแก้ Error ในแพ็ก "${report.targetLabel}"`, `Fix this error in pack "${report.targetLabel}"`),
      tr(
        lang,
        `ไฟล์: ${issue.file} บรรทัด ${issue.line} (${issue.severity})`,
        `File: ${issue.file} line ${issue.line} (${issue.severity})`,
      ),
      tr(lang, `ปัญหา: ${issue.title}`, `Issue: ${issue.title}`),
      tr(lang, `รายละเอียด: ${issue.explanation}`, `Details: ${issue.explanation}`),
      issue.snippet ? `${tr(lang, 'โค้ด', 'Code')}:\n${issue.snippet}` : '',
      !report.isArchive
        ? tr(
            lang,
            'เตรียมแผนแก้ไขไฟล์นี้ในรูปแบบ PEADDED_EDIT ให้พร้อม และถามยืนยันก่อนว่าจะให้แก้เลยไหม',
            'Prepare the complete corrected file using PEADDED_EDIT and ask if I want to apply it now.',
          )
        : tr(
            lang,
            'ขอวิธีแก้แบบสั้นและตรงจุดพร้อมตัวอย่างโค้ดที่ถูกต้อง',
            'Give a short, direct fix with corrected JSON snippet.',
          ),
    ]
      .filter(Boolean)
      .join('\n');
    void handleSendChat(prompt, {
      targetDir: report.isArchive ? undefined : report.targetPath,
      targetLabel: report.targetLabel,
      focusFiles: [issue.file],
    });
  };

  const handleAskAiForAllIssues = (targetIssues: ScanIssue[], report: ScanReport) => {
    if (targetIssues.length === 0) return;
    if (activeMode !== 'ai_agent') {
      setAiPanelOpen(true);
    }
    if (!report.isArchive) {
      setAiWorkspaceOverride({ dir: report.targetPath, label: report.targetLabel });
    }
    const issueLines = targetIssues.slice(0, 20).map((issue, idx) =>
      `${idx + 1}. [${issue.severity.toUpperCase()}] ${issue.file}:${issue.line} — ${issue.title} (${issue.explanation})`,
    );
    const focusFiles = Array.from(new Set(targetIssues.map((i) => i.file)));
    const prompt = [
      tr(
        lang,
        `ช่วยแก้ปัญหาทั้งหมด ${targetIssues.length} รายการในแพ็ก "${report.targetLabel}"`,
        `Fix all ${targetIssues.length} detected issue(s) in pack "${report.targetLabel}"`,
      ),
      issueLines.join('\n'),
      !report.isArchive
        ? tr(
            lang,
            'ช่วยเตรียมแก้ไขไฟล์ทุกไฟล์ที่เกี่ยวข้องในรูปแบบ PEADDED_EDIT ให้ครบทุกปัญหา และถามยืนยันก่อนว่าจะให้แก้ไฟล์เลยไหม',
            'Prepare complete PEADDED_EDIT file fixes for all fixable code/config issues above, and ask me whether to apply them now.',
          )
        : tr(
            lang,
            'สรุปวิธีแก้ทุกข้อแบบกระชับเรียงตามลำดับความสำคัญ',
            'Summarize exact fixes for each issue ordered by priority.',
          ),
    ].join('\n\n');

    void handleSendChat(prompt, {
      targetDir: report.isArchive ? undefined : report.targetPath,
      targetLabel: report.targetLabel,
      focusFiles,
    });
  };

  if (!settings.profile.signedIn) {
    return (
      <div className="signin-screen">
        <div className="signin-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="brand-logo">PE</div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>PEADDED v{version}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {tr(lang, 'ลงชื่อเข้าใช้งานในเครื่อง', 'Local profile sign-in')}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleToggleLanguage}
              title={tr(lang, 'เปลี่ยนภาษา', 'Switch language')}
            >
              <Globe size={13} strokeWidth={1.75} />
              <span>{lang === 'th' ? 'TH' : 'EN'}</span>
            </button>
          </div>

          <div className="field">
            <label className="field-label">{tr(lang, 'ชื่อโปรไฟล์', 'Profile Name')}</label>
            <input
              className="input"
              value={signInName}
              onChange={(e) => setSignInName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void handleUpdateSettings({
                    profile: {
                      ...settings.profile,
                      name: signInName.trim() || 'Creator',
                      signedIn: true,
                    },
                  });
                }
              }}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              void handleUpdateSettings({
                profile: {
                  ...settings.profile,
                  name: signInName.trim() || 'Creator',
                  signedIn: true,
                },
              })
            }
          >
            <LogIn size={15} strokeWidth={1.75} />
            <span>{tr(lang, 'เข้าใช้งาน', 'Sign In')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        version={version}
        activeMode={activeMode}
        collapsed={settings.sidebarCollapsed}
        theme={settings.theme}
        lang={lang}
        profile={settings.profile}
        totalErrors={totalErrors}
        onSelectMode={(mode) => {
          setActiveMode(mode);
          if (mode === 'ai_agent') setAiPanelOpen(false);
        }}
        onToggleCollapse={() =>
          void handleUpdateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })
        }
        onToggleTheme={() =>
          void handleUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onToggleLanguage={handleToggleLanguage}
        onSignOut={() =>
          void handleUpdateSettings({
            profile: { ...settings.profile, signedIn: false },
          })
        }
      />

      <div className="main-column">
        <TopBar
          lang={lang}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          projects={projects}
          activities={activities}
          notifications={notifications}
          messages={messages}
          aiPanelOpen={aiPanelOpen}
          onToggleAiPanel={() => setAiPanelOpen((v) => !v)}
          onNavigateMode={(mode) => setActiveMode(mode)}
          onOpenProject={(proj) => {
            setActiveProjectId(proj.id);
            setActiveMode('gui_creator');
          }}
          onMarkNotificationsRead={() =>
            void window.peadded.markNotificationsRead().then(setAppState)
          }
          onClearHistory={() => void window.peadded.clearHistory().then(setAppState)}
        />

        <div className="workspace-body">
          <main className="mode-scroll">
            {activeMode === 'dashboard' && (
              <DashboardMode
                version={version}
                lang={lang}
                profile={settings.profile}
                stats={stats}
                activities={activities}
                onNavigate={setActiveMode}
              />
            )}

            {activeMode === 'gui_creator' && (
              <GuiCreatorMode
                lang={lang}
                activeProject={selectedProject}
                onProjectSaved={(proj) => setActiveProjectId(proj.id)}
                onStateRefresh={setAppState}
                onNavigate={setActiveMode}
                onToast={showToast}
              />
            )}

            {activeMode === 'music_editor' && (
              <MusicEditorMode
                lang={lang}
                projects={projects}
                activeProject={activeProject}
                onSelectProject={(proj) => setActiveProjectId(proj.id)}
                onStateRefresh={setAppState}
                onNavigate={setActiveMode}
                onToast={showToast}
              />
            )}

            {activeMode === 'mcpe_music' && (
              <McpeMusicMode lang={lang} onStateRefresh={setAppState} onToast={showToast} />
            )}

            {activeMode === 'error_checker' && (
              <ErrorCheckerMode
                lang={lang}
                projects={projects}
                activeProject={activeProject}
                externalTarget={externalScanTarget}
                refreshToken={errorCheckerRefreshToken}
                onSelectProject={(proj) => {
                  setExternalScanTarget(null);
                  setActiveProjectId(proj.id);
                  setAiWorkspaceOverride(null);
                }}
                onScanTargetReady={(dir, label, isArchive) => {
                  if (!isArchive) {
                    setAiWorkspaceOverride({ dir, label });
                  }
                }}
                onStateRefresh={setAppState}
                onAskAiForIssue={handleAskAiForIssue}
                onAskAiForAllIssues={handleAskAiForAllIssues}
                onToast={showToast}
              />
            )}

            {activeMode === 'ai_agent' && (
              <AiAgentMode
                lang={lang}
                config={settings.ai}
                status={aiStatus}
                testing={aiTesting}
                sending={aiSending}
                applyingEditMsgId={applyingEditMsgId}
                messages={messages}
                attachments={attachments}
                draft={draft}
                targetDir={effectiveAiTargetDir}
                targetLabel={effectiveAiTargetLabel}
                onDraftChange={setDraft}
                onUpdateConfig={handleUpdateAIConfig}
                onTestConnection={handleTestAI}
                onPickTargetFolder={handlePickAiTargetFolder}
                onPickAttachments={handlePickAttachments}
                onRemoveAttachment={(id) =>
                  setAttachments((prev) => prev.filter((a) => a.id !== id))
                }
                onSend={handleSendChat}
                onApplyEdits={handleApplyAiEdits}
                onDeclineEdits={handleDeclineAiEdits}
                onUndoEdits={handleUndoAiEdits}
                onClearMessages={() => setMessages([])}
              />
            )}

            {activeMode === 'projects' && (
              <ProjectsMode
                lang={lang}
                projects={projects}
                activeProjectId={activeProject?.id || null}
                resourcePacksDir={resourcePacksDir}
                onSelectProject={(proj, targetMode) => {
                  setActiveProjectId(proj.id);
                  if (targetMode) setActiveMode(targetMode);
                }}
                onStateRefresh={setAppState}
                onCreateNewGui={() => {
                  setActiveProjectId(null);
                  setActiveMode('gui_creator');
                }}
                onOpenMcpeMusic={() => setActiveMode('mcpe_music')}
                onScanExternalDir={(dir, name) => {
                  setExternalScanTarget({ path: dir, label: name });
                  setActiveMode('error_checker');
                }}
                onPathDeleted={(deletedDir) => {
                  const norm = deletedDir.toLowerCase();
                  if (aiWorkspaceOverride?.dir.toLowerCase() === norm) {
                    setAiWorkspaceOverride(null);
                  }
                  if (externalScanTarget?.path.toLowerCase() === norm) {
                    setExternalScanTarget(null);
                  }
                }}
                onToast={showToast}
              />
            )}

            {(activeMode === 'settings' || activeMode === 'help') && (
              <SettingsMode
                section={activeMode}
                lang={lang}
                version={version}
                settings={settings}
                profiles={profiles}
                onUpdateSettings={handleUpdateSettings}
                onUpdateAI={handleUpdateAIConfig}
                onToast={showToast}
              />
            )}
          </main>

          {activeMode !== 'ai_agent' && (
            <AiChatPanel
              variant="drawer"
              lang={lang}
              open={aiPanelOpen}
              config={settings.ai}
              status={aiStatus}
              testing={aiTesting}
              sending={aiSending}
              applyingEditMsgId={applyingEditMsgId}
              messages={messages}
              attachments={attachments}
              draft={draft}
              targetDir={effectiveAiTargetDir}
              targetLabel={effectiveAiTargetLabel}
              onDraftChange={setDraft}
              onClose={() => setAiPanelOpen(false)}
              onUpdateConfig={handleUpdateAIConfig}
              onTestConnection={handleTestAI}
              onPickTargetFolder={handlePickAiTargetFolder}
              onPickAttachments={handlePickAttachments}
              onRemoveAttachment={(id) =>
                setAttachments((prev) => prev.filter((a) => a.id !== id))
              }
              onSend={handleSendChat}
              onApplyEdits={handleApplyAiEdits}
              onDeclineEdits={handleDeclineAiEdits}
              onUndoEdits={handleUndoAiEdits}
              onClearMessages={() => setMessages([])}
            />
          )}
        </div>
      </div>

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
