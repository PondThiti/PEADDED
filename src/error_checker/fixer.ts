import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { tr } from '../shared/i18n';
import type { AppLanguage, FixResult, ScanIssue } from '../shared/types';
import { createSolidPng } from '../main/pngEncoder';
import { removeTrailingCommas, scanPackTarget, stripJsonComments } from './scanner';

interface UndoEntry {
  relPath: string;
  existed: boolean;
  previousContent: Buffer | null;
}

interface UndoSnapshot {
  id: string;
  targetDir: string;
  createdAt: number;
  entries: UndoEntry[];
}

const undoStore = new Map<string, UndoSnapshot>();

function backupFile(targetDir: string, relPath: string, backedUp: Map<string, UndoEntry>): void {
  if (backedUp.has(relPath)) return;
  const full = path.join(targetDir, relPath);
  if (fs.existsSync(full) && fs.statSync(full).isFile()) {
    backedUp.set(relPath, {
      relPath,
      existed: true,
      previousContent: fs.readFileSync(full),
    });
  } else {
    backedUp.set(relPath, {
      relPath,
      existed: false,
      previousContent: null,
    });
  }
}

function writeTargetFile(
  targetDir: string,
  relPath: string,
  content: Buffer | string,
  backedUp: Map<string, UndoEntry>,
  changedSet: Set<string>,
): void {
  backupFile(targetDir, relPath, backedUp);
  const full = path.join(targetDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  changedSet.add(relPath);
}

function normalizeColorChannel(v: unknown): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return 0;
  if (v > 1) return Number(Math.min(1, v / 255).toFixed(3));
  return Number(Math.max(0, v).toFixed(3));
}

export function applyAutoFixesToFolder(
  targetDir: string,
  issueIds?: string[],
  lang: AppLanguage = 'th',
): FixResult {
  const report = scanPackTarget(targetDir, undefined, lang);
  if (report.isArchive) {
    return {
      appliedCount: 0,
      undoId: null,
      changedFiles: [],
      details: [
        tr(
          lang,
          'ไม่สามารถแก้ไขอัตโนมัติในไฟล์ .mcpack โดยตรงได้ กรุณานำเข้าเป็นโปรเจกต์ก่อน',
          'Cannot auto-fix .mcpack archives directly. Import as a project first.',
        ),
      ],
    };
  }

  const wantedIds = issueIds ? new Set(issueIds) : null;
  const fixable: ScanIssue[] = report.issues.filter(
    (issue) => issue.autoFixable && (!wantedIds || wantedIds.has(issue.id)),
  );

  if (fixable.length === 0) {
    return { appliedCount: 0, undoId: null, changedFiles: [], details: [] };
  }

  const backedUp = new Map<string, UndoEntry>();
  const changedFiles = new Set<string>();
  const details: string[] = [];
  let appliedCount = 0;

  const rulesPresent = new Set(fixable.map((i) => i.ruleId));

  // 1. Missing manifest.json
  if (rulesPresent.has('manifest-missing')) {
    const manifest = {
      format_version: 2,
      header: {
        name: path.basename(targetDir) || 'PEADDED GUI Pack',
        description: 'Resource Pack generated/repaired by PEADDED v0.3.8',
        uuid: crypto.randomUUID(),
        version: [1, 0, 0],
        min_engine_version: [1, 17, 0],
      },
      modules: [
        {
          description: 'GUI and resource module',
          type: 'resources',
          uuid: crypto.randomUUID(),
          version: [1, 0, 0],
        },
      ],
    };
    writeTargetFile(
      targetDir,
      'manifest.json',
      JSON.stringify(manifest, null, 2),
      backedUp,
      changedFiles,
    );
    details.push(tr(lang, 'สร้างไฟล์ manifest.json พื้นฐานพร้อม UUID ใหม่', 'Created base manifest.json with new UUIDs'));
    appliedCount++;
  }

  // 2. Strict JSON cleanup for files flagged with json-strict-cleanup
  const strictFiles = new Set(
    fixable.filter((i) => i.ruleId === 'json-strict-cleanup').map((i) => i.file),
  );
  for (const relPath of strictFiles) {
    const full = path.join(targetDir, relPath);
    if (!fs.existsSync(full)) continue;
    try {
      const raw = fs.readFileSync(full, 'utf8');
      const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw)));
      writeTargetFile(targetDir, relPath, JSON.stringify(parsed, null, 2), backedUp, changedFiles);
      details.push(`จัดรูปแบบ JSON มาตรฐานใน ${relPath}`);
      appliedCount++;
    } catch {
      // skip if still unparseable
    }
  }

  // 3. Manifest structural repairs
  const manifestFixRules = [
    'manifest-format-version',
    'manifest-uuid-invalid',
    'manifest-uuid-duplicate',
    'manifest-modules-empty',
    'manifest-min-engine',
  ];
  if (manifestFixRules.some((r) => rulesPresent.has(r))) {
    const manifestPath = path.join(targetDir, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const raw = fs.readFileSync(manifestPath, 'utf8');
        const m = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as {
          format_version?: number;
          header?: Record<string, unknown>;
          modules?: Array<Record<string, unknown>>;
        };

        if (rulesPresent.has('manifest-format-version')) {
          m.format_version = 2;
          details.push('แก้ format_version เป็น 2 ใน manifest.json');
          appliedCount++;
        }

        m.header = m.header || { name: path.basename(targetDir), version: [1, 0, 0] };

        if (rulesPresent.has('manifest-uuid-invalid')) {
          m.header.uuid = crypto.randomUUID();
          details.push('สร้าง header.uuid ใหม่ใน manifest.json');
          appliedCount++;
        }

        if (rulesPresent.has('manifest-min-engine')) {
          m.header.min_engine_version = [1, 17, 0];
          details.push('เพิ่ม min_engine_version: [1, 17, 0]');
          appliedCount++;
        }

        if (rulesPresent.has('manifest-modules-empty') || !Array.isArray(m.modules) || m.modules.length === 0) {
          m.modules = [
            {
              description: 'Resource module',
              type: 'resources',
              uuid: crypto.randomUUID(),
              version: [1, 0, 0],
            },
          ];
          details.push('เพิ่ม resources module ใน manifest.json');
          appliedCount++;
        } else if (rulesPresent.has('manifest-uuid-duplicate')) {
          m.modules[0].uuid = crypto.randomUUID();
          details.push('แยก UUID ของ module ไม่ให้ซ้ำกับ header');
          appliedCount++;
        }

        writeTargetFile(
          targetDir,
          'manifest.json',
          JSON.stringify(m, null, 2),
          backedUp,
          changedFiles,
        );
      } catch {
        // leave untouched if broken syntax
      }
    }
  }

  // 4. Fix ui/_ui_defs.json invalid structure, missing or unregistered entries
  if (
    rulesPresent.has('uidefs-invalid') ||
    rulesPresent.has('uidefs-missing-file') ||
    rulesPresent.has('uidefs-unregistered')
  ) {
    const uiDefsPath = path.join(targetDir, 'ui/_ui_defs.json');
    if (fs.existsSync(uiDefsPath)) {
      try {
        const raw = fs.readFileSync(uiDefsPath, 'utf8');
        const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as {
          ui_defs?: string[];
        };
        const current = Array.isArray(parsed.ui_defs) ? parsed.ui_defs : [];
        const validDefs = current.filter((entry) => {
          if (typeof entry !== 'string') return false;
          const clean = entry.replace(/\\/g, '/').replace(/^\/+/, '');
          return fs.existsSync(path.join(targetDir, clean));
        });

        const existingSet = new Set(validDefs.map((e) => e.replace(/\\/g, '/').replace(/^\/+/, '')));
        for (const issue of fixable.filter((i) => i.ruleId === 'uidefs-unregistered')) {
          const m =
            issue.title.match(/ไฟล์\s+([^\s]+)\s+ยังไม่ได้ลงทะเบียน/) ||
            issue.title.match(/Unregistered UI file:\s+([^\s]+)/);
          if (m && m[1] && !existingSet.has(m[1])) {
            validDefs.push(m[1]);
            existingSet.add(m[1]);
          }
        }

        if (rulesPresent.has('uidefs-invalid')) {
          const discoverDirs = ['nomedesu_config', 'nomedesu_ui', 'betmc_config', 'betmc_ui'];
          const walkUi = (dir: string, relBase: string) => {
            if (!fs.existsSync(dir)) return;
            for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
              const full = path.join(dir, ent.name);
              const rel = `${relBase}/${ent.name}`;
              if (ent.isDirectory()) walkUi(full, rel);
              else if (ent.isFile() && ent.name.endsWith('.json') && !existingSet.has(rel)) {
                validDefs.push(rel);
                existingSet.add(rel);
              }
            }
          };
          for (const d of discoverDirs) {
            walkUi(path.join(targetDir, d), d);
          }
        }

        parsed.ui_defs = validDefs;
        writeTargetFile(
          targetDir,
          'ui/_ui_defs.json',
          JSON.stringify(parsed, null, 2),
          backedUp,
          changedFiles,
        );
        details.push(
          tr(
            lang,
            'อัปเดตรายการไฟล์ใน ui/_ui_defs.json ให้ตรงกับไฟล์จริง',
            'Updated ui/_ui_defs.json entries to match existing files',
          ),
        );
        appliedCount += fixable.filter(
          (i) =>
            i.ruleId === 'uidefs-invalid' ||
            i.ruleId === 'uidefs-missing-file' ||
            i.ruleId === 'uidefs-unregistered',
        ).length;
      } catch {
        // skip
      }
    }
  }

  // 4b. Fix UI files missing top-level "namespace"
  if (rulesPresent.has('ui-missing-namespace')) {
    const nsIssues = fixable.filter((i) => i.ruleId === 'ui-missing-namespace');
    for (const issue of nsIssues) {
      const full = path.join(targetDir, issue.file);
      if (!fs.existsSync(full)) continue;
      try {
        const raw = fs.readFileSync(full, 'utf8');
        const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as Record<
          string,
          unknown
        >;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const stem = path
            .basename(issue.file, '.json')
            .toLowerCase()
            .replace(/[^a-z0-9_]+/g, '_')
            .replace(/^_+|_+$/g, '');
          const nextObj = { namespace: stem || 'custom_ui', ...parsed };
          writeTargetFile(
            targetDir,
            issue.file,
            JSON.stringify(nextObj, null, 2),
            backedUp,
            changedFiles,
          );
          details.push(
            tr(
              lang,
              `เพิ่ม namespace "${stem || 'custom_ui'}" ใน ${issue.file}`,
              `Added namespace "${stem || 'custom_ui'}" to ${issue.file}`,
            ),
          );
          appliedCount++;
        }
      } catch {
        // skip if syntax broken
      }
    }
  }

  // 5. Fix UI config.json parameters (NomeDesu_UI primary + legacy compatibility)
  if (
    rulesPresent.has('ui-frame-duration') ||
    rulesPresent.has('ui-alpha-range') ||
    rulesPresent.has('ui-color-array')
  ) {
    const uiCfgDefs = [
      {
        relFile: 'nomedesu_config/config.json',
        rootKey: 'nomedesu_main_config',
        durKey: '$nomedesu_frame_duration|default',
        durVar: '$nomedesu_frame_duration',
        gradKey: '$nomedesu_color_gradient_renderer|default',
      },
      {
        relFile: 'betmc_config/config.json',
        rootKey: 'betmc_main_config',
        durKey: '$betmc_frame_duration|default',
        durVar: '$betmc_frame_duration',
        gradKey: '$betmc_color_gradient_renderer|default',
      },
    ];

    for (const cfgDef of uiCfgDefs) {
      const cfgPath = path.join(targetDir, cfgDef.relFile);
      if (!fs.existsSync(cfgPath)) continue;
      try {
        const raw = fs.readFileSync(cfgPath, 'utf8');
        const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as Record<
          string,
          Record<string, unknown> | undefined
        >;
        const mainCfg = parsed[cfgDef.rootKey];
        if (!mainCfg) continue;

        let mutated = false;
        if (rulesPresent.has('ui-frame-duration') && cfgDef.durKey in mainCfg) {
          mainCfg[cfgDef.durKey] = 0.04;
          details.push(`ตั้งค่า ${cfgDef.durVar} เป็น 0.04`);
          appliedCount++;
          mutated = true;
        }
        if (rulesPresent.has('ui-alpha-range') && '$black_background_layer_alpha|default' in mainCfg) {
          const val = Number(mainCfg['$black_background_layer_alpha|default']);
          mainCfg['$black_background_layer_alpha|default'] = Number.isFinite(val)
            ? Math.max(0, Math.min(1, val))
            : 0.65;
          details.push('ปรับค่า alpha พื้นหลังให้อยู่ในช่วง 0.0–1.0');
          appliedCount++;
          mutated = true;
        }
        if (rulesPresent.has('ui-color-array') && cfgDef.gradKey in mainCfg) {
          const arr = Array.isArray(mainCfg[cfgDef.gradKey])
            ? (mainCfg[cfgDef.gradKey] as unknown[])
            : [0, 0, 0, 0.8];
          mainCfg[cfgDef.gradKey] = [
            normalizeColorChannel(arr[0]),
            normalizeColorChannel(arr[1]),
            normalizeColorChannel(arr[2]),
            arr[3] !== undefined ? normalizeColorChannel(arr[3]) : 0.8,
          ];
          details.push('แปลงค่าสี Gradient เป็นช่วง 0.0–1.0');
          appliedCount++;
          mutated = true;
        }
        if (mutated) {
          writeTargetFile(
            targetDir,
            cfgDef.relFile,
            JSON.stringify(parsed, null, 2),
            backedUp,
            changedFiles,
          );
        }
      } catch {
        // skip
      }
    }
  }

  // 6. Fix sounds/sound_definitions.json schema wrapper & missing stream: true
  if (rulesPresent.has('sound-definitions-schema') || rulesPresent.has('sound-missing-stream')) {
    const soundPath = path.join(targetDir, 'sounds/sound_definitions.json');
    if (fs.existsSync(soundPath)) {
      try {
        const raw = fs.readFileSync(soundPath, 'utf8');
        let parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as Record<
          string,
          unknown
        >;
        let changed = false;
        if (
          rulesPresent.has('sound-definitions-schema') &&
          !(typeof parsed.sound_definitions === 'object' && parsed.sound_definitions !== null)
        ) {
          const inner: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (k !== 'format_version') inner[k] = v;
          }
          parsed = { format_version: '1.14.0', sound_definitions: inner };
          details.push(
            tr(
              lang,
              'อัปเกรด sounds/sound_definitions.json เป็นโครงสร้าง format_version 1.14.0',
              'Upgraded sounds/sound_definitions.json to format_version 1.14.0 wrapper',
            ),
          );
          appliedCount++;
          changed = true;
        }
        const root =
          (parsed.sound_definitions as Record<string, unknown> | undefined) ?? parsed;
        let touched = 0;
        if (rulesPresent.has('sound-missing-stream')) {
          for (const [soundId, def] of Object.entries(root)) {
            if (soundId === 'format_version' || !def || typeof def !== 'object') continue;
            const sounds = (def as { sounds?: unknown[] }).sounds;
            if (!Array.isArray(sounds)) continue;
            for (const item of sounds) {
              if (typeof item === 'object' && item !== null) {
                const obj = item as { name?: string; stream?: boolean; load_on_low_memory?: boolean };
                if (
                  (soundId.includes('music') || (obj.name && obj.name.includes('music'))) &&
                  obj.stream !== true
                ) {
                  obj.stream = true;
                  obj.load_on_low_memory = true;
                  touched++;
                }
              }
            }
          }
        }
        if (touched > 0) {
          details.push(`เปิด stream: true ให้รายการเพลง ${touched} รายการ`);
          appliedCount += touched;
          changed = true;
        }
        if (changed) {
          writeTargetFile(
            targetDir,
            'sounds/sound_definitions.json',
            JSON.stringify(parsed, null, 2),
            backedUp,
            changedFiles,
          );
        }
      } catch {
        // skip
      }
    }
  }

  // 6b. Fix known renamed vanilla control override (hud_player -> hud_player_renderer)
  if (rulesPresent.has('ui-unknown-vanilla-control')) {
    const hudPath = path.join(targetDir, 'ui/hud_screen.json');
    if (fs.existsSync(hudPath)) {
      try {
        const raw = fs.readFileSync(hudPath, 'utf8');
        const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as Record<string, unknown>;
        if ('hud_player' in parsed && !('hud_player_renderer' in parsed)) {
          parsed.hud_player_renderer = parsed.hud_player;
          delete parsed.hud_player;
          writeTargetFile(
            targetDir,
            'ui/hud_screen.json',
            JSON.stringify(parsed, null, 2),
            backedUp,
            changedFiles,
          );
          details.push(
            tr(
              lang,
              'เปลี่ยน hud_player เป็น hud_player_renderer ใน ui/hud_screen.json',
              'Renamed hud_player to hud_player_renderer in ui/hud_screen.json',
            ),
          );
          appliedCount++;
        }
      } catch {
        // skip
      }
    }
  }

  // 7. Create pack_icon.png if missing
  if (rulesPresent.has('pack-icon-missing')) {
    const iconBuf = createSolidPng(128, 128, 37, 99, 235, 255);
    writeTargetFile(targetDir, 'pack_icon.png', iconBuf, backedUp, changedFiles);
    details.push('สร้างไฟล์ pack_icon.png พื้นฐาน');
    appliedCount++;
  }

  let undoId: string | null = null;
  if (backedUp.size > 0) {
    undoId = crypto.randomUUID();
    undoStore.set(undoId, {
      id: undoId,
      targetDir,
      createdAt: Date.now(),
      entries: Array.from(backedUp.values()),
    });
    // Keep only the latest 10 undo snapshots in memory
    if (undoStore.size > 10) {
      const oldestKey = undoStore.keys().next().value;
      if (oldestKey) undoStore.delete(oldestKey);
    }
  }

  return {
    appliedCount,
    undoId,
    changedFiles: Array.from(changedFiles),
    details,
  };
}

export function undoAutoFixesById(undoId: string): { restoredCount: number } {
  const snapshot = undoStore.get(undoId);
  if (!snapshot) return { restoredCount: 0 };

  let restoredCount = 0;
  for (const entry of snapshot.entries) {
    const full = path.join(snapshot.targetDir, entry.relPath);
    if (entry.existed && entry.previousContent) {
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, entry.previousContent);
      restoredCount++;
    } else if (!entry.existed && fs.existsSync(full)) {
      fs.unlinkSync(full);
      restoredCount++;
    }
  }

  undoStore.delete(undoId);
  return { restoredCount };
}
