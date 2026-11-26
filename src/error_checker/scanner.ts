import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { tr } from '../shared/i18n';
import type { AppLanguage, ScanIssue, ScanReport } from '../shared/types';

interface VirtualPack {
  files: Map<string, Buffer>;
  isArchive: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STRICT_JSON_FILES = new Set([
  'manifest.json',
  'ui/_ui_defs.json',
  'sounds/sound_definitions.json',
]);

function normalizeRel(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\/+/, '');
}

export function stripJsonComments(raw: string): string {
  let out = '';
  let inStr = false;
  let escaped = false;
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (inStr) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inStr = false;
      }
      i++;
      continue;
    }

    if (ch === '"') {
      inStr = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i++;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) {
        if (raw[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
      continue;
    }

    out += ch;
    i++;
  }
  return out;
}

export function removeTrailingCommas(jsonText: string): string {
  return jsonText.replace(/,\s*([}\]])/g, '$1');
}

function findLineNumber(text: string, needle: string): number {
  const idx = text.indexOf(needle);
  if (idx < 0) return 1;
  return text.slice(0, idx).split('\n').length;
}

function extractSnippet(text: string, line: number): string {
  const lines = text.split(/\r?\n/);
  const start = Math.max(0, line - 2);
  const end = Math.min(lines.length, line + 2);
  return lines
    .slice(start, end)
    .map((l, idx) => `${start + idx + 1} | ${l}`)
    .join('\n');
}

function parseJsonPositionLine(raw: string, errMsg: string): number {
  const posMatch = errMsg.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    return raw.slice(0, pos).split('\n').length;
  }
  const lineMatch = errMsg.match(/line\s+(\d+)/i);
  if (lineMatch) {
    return Number(lineMatch[1]);
  }
  return 1;
}

function loadPackFromDisk(targetPath: string): VirtualPack {
  const files = new Map<string, Buffer>();
  const stat = fs.statSync(targetPath);

  if (stat.isFile()) {
    const zip = new AdmZip(targetPath);
    const entries = zip.getEntries().filter((e) => !e.isDirectory);
    let prefix = '';
    const manifestEntry = entries.find((e) => normalizeRel(e.entryName).endsWith('manifest.json'));
    if (manifestEntry) {
      const rel = normalizeRel(manifestEntry.entryName);
      const slash = rel.lastIndexOf('/');
      if (slash >= 0) prefix = rel.slice(0, slash + 1);
    }

    for (const entry of entries) {
      let rel = normalizeRel(entry.entryName);
      if (prefix && rel.startsWith(prefix)) {
        rel = rel.slice(prefix.length);
      }
      if (rel) files.set(rel, entry.getData());
    }
    return { files, isArchive: true };
  }

  function walk(dir: string, base: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.peadded_backup' || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      const rel = base ? `${base}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else if (entry.isFile()) {
        files.set(normalizeRel(rel), fs.readFileSync(full));
      }
    }
  }

  walk(targetPath, '');
  return { files, isArchive: false };
}

function hasFileWithAnyExt(files: Map<string, Buffer>, basePath: string, exts: string[]): boolean {
  const norm = normalizeRel(basePath);
  if (files.has(norm)) return true;
  for (const ext of exts) {
    if (files.has(`${norm}${ext}`)) return true;
  }
  return false;
}

export function scanPackTarget(
  targetPath: string,
  label?: string,
  lang: AppLanguage = 'th',
): ScanReport {
  const pack = loadPackFromDisk(targetPath);
  const { files, isArchive } = pack;
  const issues: ScanIssue[] = [];
  let issueSeq = 1;

  const pushIssue = (issue: Omit<ScanIssue, 'id'>) => {
    issues.push({
      ...issue,
      id: `issue-${issueSeq++}`,
      autoFixable: !isArchive && issue.autoFixable,
    });
  };

  // 1. Check manifest.json
  const manifestBuf = files.get('manifest.json');
  if (!manifestBuf) {
    pushIssue({
      ruleId: 'manifest-missing',
      severity: 'error',
      file: 'manifest.json',
      line: 1,
      title: tr(lang, 'ไม่พบไฟล์ manifest.json', 'Missing manifest.json'),
      explanation: tr(
        lang,
        'Minecraft Bedrock ต้องใช้ไฟล์ manifest.json ที่โฟลเดอร์หลักเพื่ออ่านชื่อและ UUID ของแพ็ก',
        'Minecraft Bedrock requires a manifest.json file in the pack root to read the pack name and UUIDs.',
      ),
      steps: [
        tr(lang, 'สร้างไฟล์ manifest.json ที่โฟลเดอร์หลักของโปรเจกต์', 'Create manifest.json in the pack root folder.'),
        tr(lang, 'กำหนด format_version เป็น 2 พร้อม header และ modules แบบ resources', 'Set format_version to 2 with header and a resources module.'),
        tr(lang, 'กดปุ่ม "แก้ทั้งหมด" เพื่อให้ระบบสร้างโครงสร้างเริ่มต้นให้อัตโนมัติ', 'Click "Fix All" to generate a valid manifest automatically.'),
      ],
      autoFixable: true,
      fixDescription: tr(lang, 'สร้างไฟล์ manifest.json พื้นฐานพร้อม UUID ใหม่', 'Create base manifest.json with fresh UUIDs'),
    });
  } else {
    const raw = manifestBuf.toString('utf8');
    try {
      const cleaned = removeTrailingCommas(stripJsonComments(raw));
      const hadTrailingOrComment =
        cleaned !== raw &&
        (() => {
          try {
            JSON.parse(raw);
            return false;
          } catch {
            return true;
          }
        })();

      if (hadTrailingOrComment) {
        const line = parseJsonPositionLine(raw, '');
        pushIssue({
          ruleId: 'json-strict-cleanup',
          severity: 'error',
          file: 'manifest.json',
          line,
          title: tr(lang, 'manifest.json มีคอมเมนต์หรือลูกน้ำเกิน', 'Comments or trailing commas in manifest.json'),
          explanation: tr(
            lang,
            'ไฟล์ manifest.json ต้องเป็น JSON มาตรฐานเท่านั้น ถ้ามีเครื่องหมาย , เกินหลังตัวสุดท้าย เกมจะโหลดแพ็กไม่ขึ้น',
            'manifest.json must be strict JSON. Comments or trailing commas prevent the game from loading the pack.',
          ),
          steps: [
            tr(lang, 'เปิดไฟล์ manifest.json', 'Open manifest.json.'),
            tr(lang, 'ลบคอมเมนต์ // และเครื่องหมาย , ที่อยู่ก่อน } หรือ ]', 'Remove // comments and trailing commas before } or ].'),
            tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อให้ระบบจัดรูปแบบ JSON ใหม่ให้ถูกต้อง', 'Or click "Fix All" to clean and reformat automatically.'),
          ],
          snippet: extractSnippet(raw, line),
          autoFixable: true,
          fixDescription: tr(lang, 'ลบคอมเมนต์และลูกน้ำเกินใน manifest.json', 'Strip comments and trailing commas in manifest.json'),
        });
      }

      const manifest = JSON.parse(cleaned) as {
        format_version?: number;
        header?: {
          name?: string;
          uuid?: string;
          version?: unknown;
          min_engine_version?: unknown;
        };
        modules?: Array<{ type?: string; uuid?: string }>;
      };

      if (manifest.format_version !== 2) {
        const line = findLineNumber(raw, '"format_version"');
        pushIssue({
          ruleId: 'manifest-format-version',
          severity: 'error',
          file: 'manifest.json',
          line,
          title: tr(lang, 'format_version ใน manifest.json ไม่ใช่ 2', 'manifest.json format_version is not 2'),
          explanation: tr(
            lang,
            'แพ็ก GUI และ Resource Pack รุ่นปัจจุบันต้องใช้ format_version: 2',
            'Modern Bedrock GUI and resource packs require format_version: 2.',
          ),
          steps: [
            tr(lang, 'เปิดไฟล์ manifest.json', 'Open manifest.json.'),
            tr(lang, 'เปลี่ยนค่า "format_version" เป็น 2', 'Change "format_version" to 2.'),
            tr(lang, 'บันทึกไฟล์แล้วสแกนใหม่อีกครั้ง', 'Save the file and scan again.'),
          ],
          snippet: extractSnippet(raw, line),
          autoFixable: true,
          fixDescription: tr(lang, 'ตั้งค่า format_version เป็น 2', 'Set format_version to 2'),
        });
      }

      const headerUuid = manifest.header?.uuid || '';
      if (!UUID_REGEX.test(headerUuid)) {
        const line = findLineNumber(raw, '"uuid"');
        pushIssue({
          ruleId: 'manifest-uuid-invalid',
          severity: 'error',
          file: 'manifest.json',
          line,
          title: tr(lang, 'UUID ของ header ไม่ถูกต้องหรือว่างเปล่า', 'Invalid or empty header UUID'),
          explanation: tr(
            lang,
            'เกมใช้ UUID แยกแพ็กออกจากกัน ถ้ารูปแบบผิดเกมจะปฏิเสธการนำเข้า',
            'Minecraft uses UUIDs to identify packs. Malformed UUIDs cause import failures.',
          ),
          steps: [
            tr(lang, 'สร้าง UUID v4 ชุดใหม่ (รูปแบบ 8-4-4-4-12 ตัวอักษร)', 'Generate a new UUID v4 (8-4-4-4-12 hex format).'),
            tr(lang, 'นำไปใส่ใน header.uuid ของ manifest.json', 'Place it in header.uuid inside manifest.json.'),
            tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อสุ่ม UUID ที่ถูกต้องให้ทันที', 'Or click "Fix All" to generate valid UUIDs automatically.'),
          ],
          snippet: extractSnippet(raw, line),
          autoFixable: true,
          fixDescription: tr(lang, 'สุ่ม UUID v4 ใหม่ให้ header และ modules', 'Generate new UUID v4 values for header and modules'),
        });
      }

      const modules = Array.isArray(manifest.modules) ? manifest.modules : [];
      if (modules.length === 0) {
        pushIssue({
          ruleId: 'manifest-modules-empty',
          severity: 'error',
          file: 'manifest.json',
          line: findLineNumber(raw, '"modules"'),
          title: tr(lang, 'ไม่มีรายการ modules ใน manifest.json', 'Empty modules array in manifest.json'),
          explanation: tr(
            lang,
            'หากไม่มี module ประเภท resources เกมจะไม่รู้ว่าแพ็กนี้คือ Resource Pack',
            'Without a resources module, Minecraft will not recognize this folder as a Resource Pack.',
          ),
          steps: [
            tr(lang, 'เพิ่มอาร์เรย์ "modules" ใน manifest.json', 'Add a "modules" array to manifest.json.'),
            tr(lang, 'ใส่รายการที่มี "type": "resources", "uuid" และ "version": [1, 0, 0]', 'Include an entry with "type": "resources", "uuid", and "version": [1, 0, 0].'),
            tr(lang, 'บันทึกไฟล์แล้วทดสอบโหลดในเกม', 'Save and re-test in Minecraft.'),
          ],
          autoFixable: true,
          fixDescription: tr(lang, 'เพิ่ม resources module เริ่มต้นใน manifest.json', 'Add default resources module to manifest.json'),
        });
      } else {
        const modUuid = modules[0]?.uuid || '';
        if (!UUID_REGEX.test(modUuid) || (headerUuid && modUuid === headerUuid)) {
          const line = findLineNumber(raw, '"modules"');
          pushIssue({
            ruleId: 'manifest-uuid-duplicate',
            severity: 'error',
            file: 'manifest.json',
            line,
            title: tr(lang, 'UUID ของ module ซ้ำกับ header หรือรูปแบบไม่ถูกต้อง', 'Module UUID duplicates header or is invalid'),
            explanation: tr(
              lang,
              'header.uuid และ modules[0].uuid ห้ามซ้ำกัน มิฉะนั้นเกมจะขึ้นข้อความ Manifest error',
              'header.uuid and modules[0].uuid must be distinct valid UUIDs or Bedrock shows a Manifest error.',
            ),
            steps: [
              tr(lang, 'เปิด manifest.json แล้วดูค่า uuid ทั้งสองจุด', 'Open manifest.json and compare both UUID fields.'),
              tr(lang, 'เปลี่ยน modules[0].uuid เป็น UUID ใหม่ที่ไม่ซ้ำกับ header.uuid', 'Replace modules[0].uuid with a new distinct UUID.'),
              tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อแยก UUID ให้อัตโนมัติ', 'Or click "Fix All" to assign a distinct UUID automatically.'),
            ],
            snippet: extractSnippet(raw, line),
            autoFixable: true,
            fixDescription: tr(lang, 'สุ่ม UUID ใหม่ให้ modules ไม่ซ้ำกับ header', 'Generate a unique UUID for modules[0]'),
          });
        }
      }

      if (!Array.isArray(manifest.header?.min_engine_version)) {
        const line = findLineNumber(raw, '"header"');
        pushIssue({
          ruleId: 'manifest-min-engine',
          severity: 'warning',
          file: 'manifest.json',
          line,
          title: tr(lang, 'ไม่ได้กำหนด min_engine_version', 'Missing min_engine_version'),
          explanation: tr(
            lang,
            'NomeDesu_UI ใช้ฟีเจอร์ JSON UI ตั้งแต่เวอร์ชัน 1.17.0 ขึ้นไป ควรระบุ min_engine_version ให้ชัดเจน',
            'NomeDesu_UI relies on JSON UI features from 1.17.0+. Specifying min_engine_version is recommended.',
          ),
          steps: [
            tr(lang, 'เปิดไฟล์ manifest.json ในส่วน header', 'Open the header section of manifest.json.'),
            tr(lang, 'เพิ่ม "min_engine_version": [1, 17, 0]', 'Add "min_engine_version": [1, 17, 0].'),
            tr(lang, 'บันทึกและตรวจสอบอีกครั้ง', 'Save and rescan.'),
          ],
          snippet: extractSnippet(raw, line),
          autoFixable: true,
          fixDescription: tr(lang, 'เพิ่ม min_engine_version: [1, 17, 0]', 'Add min_engine_version: [1, 17, 0]'),
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const line = parseJsonPositionLine(raw, msg);
      pushIssue({
        ruleId: 'json-syntax',
        severity: 'error',
        file: 'manifest.json',
        line,
        title: tr(lang, 'โครงสร้าง JSON ใน manifest.json ผิดพลาด', 'JSON syntax error in manifest.json'),
        explanation: tr(lang, `ตัวอ่าน JSON แจ้งข้อผิดพลาด: ${msg}`, `JSON parser reported: ${msg}`),
        steps: [
          tr(lang, `เปิดไฟล์ manifest.json แล้วไปที่บรรทัด ${line}`, `Open manifest.json at line ${line}.`),
          tr(lang, 'ตรวจดูเครื่องหมายปีกกา { }, เครื่องหมายคำพูด " " และลูกน้ำ , ที่หายไปหรือเกินมา', 'Check for missing or extra braces { }, quotes " ", or commas.'),
          tr(lang, 'กดปุ่ม "ให้ AI ช่วยแก้" เพื่อช่วยชี้จุดผิดในโค้ดได้ทันที', 'Click "Fix with AI Agent" for a targeted code fix.'),
        ],
        snippet: extractSnippet(raw, line),
        autoFixable: false,
      });
    }
  }

  // 2. Check pack_icon.png
  if (!files.has('pack_icon.png')) {
    pushIssue({
      ruleId: 'pack-icon-missing',
      severity: 'info',
      file: 'pack_icon.png',
      line: 1,
      title: tr(lang, 'ยังไม่มีไอคอนแพ็ก (pack_icon.png)', 'Missing pack icon (pack_icon.png)'),
      explanation: tr(
        lang,
        'ไม่มีผลต่อการทำงานของเกม แต่ในหน้ารวม Resource Packs จะแสดงรูปว่างแทนไอคอน',
        'Optional for gameplay, but Minecraft will show a blank placeholder in the Resource Packs list.',
      ),
      steps: [
        tr(lang, 'เตรียมรูปขนาดสี่เหลี่ยมจัตุรัส (เช่น 128x128 หรือ 256x256 PNG)', 'Prepare a square PNG image (e.g. 128x128 or 256x256).'),
        tr(lang, 'ตั้งชื่อเป็น pack_icon.png แล้ววางไว้ที่โฟลเดอร์หลักของแพ็ก', 'Save it as pack_icon.png in the pack root folder.'),
        tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อให้ระบบสร้างไอคอนพื้นฐานให้', 'Or click "Fix All" to generate a default icon.'),
      ],
      autoFixable: true,
      fixDescription: tr(lang, 'สร้างไฟล์ pack_icon.png พื้นฐาน', 'Generate a default pack_icon.png'),
    });
  }

  // 3. Validate all JSON files in pack
  const parsedJsonFiles = new Map<string, { raw: string; data: Record<string, unknown> }>();
  for (const [relPath, buf] of files.entries()) {
    if (!relPath.toLowerCase().endsWith('.json')) continue;
    if (relPath === 'manifest.json') continue;

    const raw = buf.toString('utf8');
    const isStrict = STRICT_JSON_FILES.has(relPath);
    try {
      const stripped = stripJsonComments(raw);
      const cleaned = removeTrailingCommas(stripped);
      if (isStrict) {
        try {
          JSON.parse(raw);
        } catch {
          JSON.parse(cleaned);
          const line = parseJsonPositionLine(raw, '');
          pushIssue({
            ruleId: 'json-strict-cleanup',
            severity: 'error',
            file: relPath,
            line,
            title: tr(lang, `ไฟล์ ${relPath} มีคอมเมนต์หรือลูกน้ำเกิน`, `Comments or trailing commas in ${relPath}`),
            explanation: tr(
              lang,
              'ไฟล์ระบบของ Bedrock นี้ต้องใช้ JSON มาตรฐาน ไม่มีคอมเมนต์หรือลูกน้ำเกินท้ายรายการ',
              'This Bedrock system file requires strict JSON with no comments or trailing commas.',
            ),
            steps: [
              tr(lang, `เปิดไฟล์ ${relPath}`, `Open ${relPath}.`),
              tr(lang, 'ลบคอมเมนต์และเครื่องหมาย , หลังรายการสุดท้าย', 'Remove comments and any trailing commas.'),
              tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อจัดรูปแบบไฟล์ให้ถูกต้อง', 'Or click "Fix All" to format it cleanly.'),
            ],
            snippet: extractSnippet(raw, line),
            autoFixable: true,
            fixDescription: tr(lang, `จัดรูปแบบ JSON มาตรฐานใน ${relPath}`, `Clean and format strict JSON in ${relPath}`),
          });
        }
      }
      const data = JSON.parse(cleaned) as Record<string, unknown>;
      parsedJsonFiles.set(relPath, { raw, data });

      if (
        (relPath.startsWith('nomedesu_ui/') || relPath.startsWith('betmc_ui/') || relPath.startsWith('ui/')) &&
        relPath !== 'ui/_ui_defs.json' &&
        relPath !== 'ui/_global_variables.json'
      ) {
        if (typeof data.namespace !== 'string' || !data.namespace.trim()) {
          pushIssue({
            ruleId: 'ui-missing-namespace',
            severity: 'error',
            file: relPath,
            line: 1,
            title: tr(lang, 'ไฟล์ UI ไม่มี "namespace"', 'UI file is missing "namespace"'),
            explanation: tr(
              lang,
              `ไฟล์ ${relPath} ต้องประกาศ "namespace" ไว้ด้านบนสุด เพื่อให้หน้าจออื่นอ้างอิง control ได้`,
              `${relPath} must declare a top-level "namespace" so other screens can reference its controls.`,
            ),
            steps: [
              tr(lang, `เปิดไฟล์ ${relPath}`, `Open ${relPath}.`),
              tr(lang, 'เพิ่มคีย์ "namespace": "ชื่อ_namespace" ไว้บรรทัดแรกในอ็อบเจกต์หลัก', 'Add "namespace": "your_namespace" at the top of the JSON object.'),
              tr(lang, 'ตรวจให้ตรงกับชื่อที่ใช้ใน @namespace.control ของไฟล์อื่น', 'Ensure it matches @namespace.control references in other files.'),
            ],
            snippet: extractSnippet(raw, 1),
            autoFixable: true,
            fixDescription: tr(
              lang,
              `เพิ่ม "namespace" อัตโนมัติใน ${relPath}`,
              `Add missing "namespace" key to ${relPath}`,
            ),
          });
        }

        // Check for Bedrock JSON UI modifications with non-array "value" (silently ignored by Bedrock engine)
        const checkModifications = (node: unknown) => {
          if (!node || typeof node !== 'object') return;
          if (Array.isArray(node)) {
            for (const item of node) checkModifications(item);
            return;
          }
          const rec = node as Record<string, unknown>;
          if (Array.isArray(rec.modifications)) {
            for (const mod of rec.modifications) {
              if (!mod || typeof mod !== 'object') continue;
              const m = mod as { operation?: string; value?: unknown };
              if (
                m.operation &&
                ['insert_front', 'insert_back', 'insert_after', 'insert_before', 'replace'].includes(m.operation) &&
                m.value !== undefined &&
                !Array.isArray(m.value)
              ) {
                const line = findLineNumber(raw, '"modifications"');
                pushIssue({
                  ruleId: 'ui-modifications-value-array',
                  severity: 'error',
                  file: relPath,
                  line,
                  title: tr(
                    lang,
                    `modifications.${m.operation} ต้องใส่ "value" เป็นอาร์เรย์ [ ... ]`,
                    `modifications.${m.operation} "value" must be an array [ ... ]`,
                  ),
                  explanation: tr(
                    lang,
                    'Minecraft Bedrock JSON UI บังคับให้คีย์ "value" ใน modifications เป็นอาร์เรย์ [ { ... } ] มิฉะนั้นเกมจะไม่โหลด UI ที่แทรกเข้าไป',
                    'Bedrock JSON UI requires modifications "value" to be an array [ { ... } ]. A raw object is silently dropped in-game.',
                  ),
                  steps: [
                    tr(lang, `เปิดไฟล์ ${relPath} ที่บรรทัด ${line}`, `Open ${relPath} at line ${line}.`),
                    tr(lang, 'ครอบค่า "value": { ... } ด้วยวงเล็บเหลี่ยมเป็น "value": [ { ... } ]', 'Wrap "value": { ... } in square brackets as "value": [ { ... } ].'),
                  ],
                  snippet: extractSnippet(raw, line),
                  autoFixable: false,
                });
                return;
              }
            }
          }
          for (const v of Object.values(rec)) checkModifications(v);
        };
        checkModifications(data);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const line = parseJsonPositionLine(raw, msg);
      pushIssue({
        ruleId: 'json-syntax',
        severity: 'error',
        file: relPath,
        line,
        title: tr(lang, `JSON ผิดรูปแบบใน ${relPath}`, `JSON syntax error in ${relPath}`),
        explanation: tr(lang, `ไม่สามารถอ่านไฟล์ JSON ได้: ${msg}`, `Failed to parse JSON: ${msg}`),
        steps: [
          tr(lang, `เปิดไฟล์ ${relPath} ที่บรรทัด ${line}`, `Open ${relPath} at line ${line}.`),
          tr(lang, 'ตรวจวงเล็บปีกกา { } เครื่องหมายคำพูด " " และลูกน้ำคั่นแต่ละบรรทัด', 'Verify braces { }, quotes " ", and commas between entries.'),
          tr(lang, 'หากไม่แน่ใจ กดปุ่ม "ให้ AI ช่วยแก้" เพื่อส่งโค้ดช่วงนี้ไปวิเคราะห์', 'Click "Fix with AI Agent" to diagnose this snippet.'),
        ],
        snippet: extractSnippet(raw, line),
        autoFixable: false,
      });
    }
  }

  // 4. Validate ui/_ui_defs.json references
  const uiDefsParsed = parsedJsonFiles.get('ui/_ui_defs.json');
  if (uiDefsParsed) {
    const uiDefs = uiDefsParsed.data.ui_defs;
    const raw = uiDefsParsed.raw;
    if (!Array.isArray(uiDefs)) {
      pushIssue({
        ruleId: 'uidefs-invalid',
        severity: 'error',
        file: 'ui/_ui_defs.json',
        line: 1,
        title: tr(lang, 'ui_defs ไม่ใช่อาร์เรย์', 'ui_defs is not an array'),
        explanation: tr(
          lang,
          'ไฟล์ ui/_ui_defs.json ต้องมีคีย์ "ui_defs": [ ... ] สำหรับลงทะเบียนไฟล์ UI',
          'ui/_ui_defs.json must contain a "ui_defs": [ ... ] array listing every custom UI file.',
        ),
        steps: [
          tr(lang, 'เปิดไฟล์ ui/_ui_defs.json', 'Open ui/_ui_defs.json.'),
          tr(lang, 'แก้ให้มีรูปแบบ { "ui_defs": [ "nomedesu_config/config.json" ] }', 'Set format to { "ui_defs": [ "nomedesu_config/config.json" ] }.'),
          tr(lang, 'บันทึกและสแกนใหม่', 'Save and scan again.'),
        ],
        snippet: extractSnippet(raw, 1),
        autoFixable: true,
        fixDescription: tr(
          lang,
          'สร้างอาร์เรย์ ui_defs ใหม่ใน ui/_ui_defs.json ให้ตรงกับไฟล์ UI ที่มีอยู่',
          'Rebuild ui_defs array in ui/_ui_defs.json from existing UI files',
        ),
      });
    } else {
      const registered = new Set<string>();
      for (const entry of uiDefs) {
        if (typeof entry !== 'string') continue;
        const norm = normalizeRel(entry);
        registered.add(norm);
        if (!files.has(norm)) {
          const line = findLineNumber(raw, entry);
          pushIssue({
            ruleId: 'uidefs-missing-file',
            severity: 'error',
            file: 'ui/_ui_defs.json',
            line,
            title: tr(lang, `อ้างอิงไฟล์ UI ที่ไม่มีอยู่จริง: ${norm}`, `Referenced UI file missing: ${norm}`),
            explanation: tr(
              lang,
              'ไฟล์นี้ถูกระบุไว้ใน ui/_ui_defs.json แต่ไม่พบในโปรเจกต์ ทำให้เกมแจ้ง Content Log Error',
              'This file is listed in ui/_ui_defs.json but does not exist in the pack, causing a Content Log error.',
            ),
            steps: [
              tr(lang, `ตรวจสอบว่าไฟล์ ${norm} ถูกลบหรือพิมพ์ชื่อผิดหรือไม่`, `Check whether ${norm} was deleted or misspelled.`),
              tr(lang, 'หากไม่ได้ใช้แล้ว ให้ลบบรรทัดนี้ออกจาก ui/_ui_defs.json', 'If no longer needed, remove this line from ui/_ui_defs.json.'),
              tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อลบรายการที่ไฟล์หายออกอัตโนมัติ', 'Or click "Fix All" to remove missing entries automatically.'),
            ],
            snippet: extractSnippet(raw, line),
            autoFixable: true,
            fixDescription: tr(lang, `ลบรายการ ${norm} ที่ไม่พบไฟล์ออกจาก ui/_ui_defs.json`, `Remove missing entry ${norm} from ui/_ui_defs.json`),
          });
        }
      }

      for (const relPath of files.keys()) {
        if (
          (relPath.startsWith('nomedesu_config/') ||
            relPath.startsWith('nomedesu_ui/') ||
            relPath.startsWith('betmc_config/') ||
            relPath.startsWith('betmc_ui/')) &&
          relPath.endsWith('.json') &&
          !registered.has(relPath)
        ) {
          pushIssue({
            ruleId: 'uidefs-unregistered',
            severity: 'warning',
            file: 'ui/_ui_defs.json',
            line: 1,
            title: tr(lang, `ไฟล์ ${relPath} ยังไม่ได้ลงทะเบียนใน _ui_defs.json`, `Unregistered UI file: ${relPath}`),
            explanation: tr(
              lang,
              'ไฟล์ JSON UI ที่ไม่ได้ลงชื่อไว้ใน ui/_ui_defs.json จะไม่ถูกเกมโหลดมาใช้งาน',
              'JSON UI files not listed in ui/_ui_defs.json will not be loaded by Minecraft.',
            ),
            steps: [
              tr(lang, 'เปิดไฟล์ ui/_ui_defs.json', 'Open ui/_ui_defs.json.'),
              tr(lang, `เพิ่ม "${relPath}" เข้าไปในอาร์เรย์ ui_defs`, `Add "${relPath}" to the ui_defs array.`),
              tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อให้ระบบเพิ่มชื่อไฟล์ให้อัตโนมัติ', 'Or click "Fix All" to register it automatically.'),
            ],
            autoFixable: true,
            fixDescription: tr(lang, `ลงทะเบียน ${relPath} ใน ui/_ui_defs.json`, `Register ${relPath} in ui/_ui_defs.json`),
          });
        }
      }
    }
  }

  // 5. Validate UI config.json parameters
  const uiCfgDefs = [
    {
      file: 'nomedesu_config/config.json',
      rootKey: 'nomedesu_main_config',
      durKey: '$nomedesu_frame_duration|default',
      durVar: '$nomedesu_frame_duration',
      gradKey: '$nomedesu_color_gradient_renderer|default',
      gradVar: '$nomedesu_color_gradient_renderer',
    },
    {
      file: 'betmc_config/config.json',
      rootKey: 'betmc_main_config',
      durKey: '$betmc_frame_duration|default',
      durVar: '$betmc_frame_duration',
      gradKey: '$betmc_color_gradient_renderer|default',
      gradVar: '$betmc_color_gradient_renderer',
    },
  ];

  for (const cfgDef of uiCfgDefs) {
    const parsedCfg = parsedJsonFiles.get(cfgDef.file);
    if (!parsedCfg) continue;
    const mainCfg = parsedCfg.data[cfgDef.rootKey] as Record<string, unknown> | undefined;
    const raw = parsedCfg.raw;
    if (mainCfg && typeof mainCfg === 'object') {
      const dur = mainCfg[cfgDef.durKey];
      if (typeof dur === 'number' && (dur <= 0 || dur > 2)) {
        const line = findLineNumber(raw, cfgDef.durVar);
        pushIssue({
          ruleId: 'ui-frame-duration',
          severity: 'warning',
          file: cfgDef.file,
          line,
          title: tr(lang, 'ความเร็วเฟรมอนิเมชันอยู่นอกช่วงที่เหมาะสม', 'Animation frame duration out of range'),
          explanation: tr(
            lang,
            `ค่า ${cfgDef.durVar} ปัจจุบันคือ ${dur} วินาที ค่าที่แนะนำสำหรับ NomeDesu_UI คือ 0.02–0.15 วินาทีต่อเฟรม`,
            `${cfgDef.durVar} is currently ${dur}s. Recommended range for NomeDesu_UI is 0.02–0.15s per frame.`,
          ),
          steps: [
            tr(lang, `เปิด ${cfgDef.file}`, `Open ${cfgDef.file}.`),
            tr(lang, `แก้ "${cfgDef.durKey}" เป็น 0.04`, `Set "${cfgDef.durKey}" to 0.04.`),
            tr(lang, 'หรือปรับความเร็วใหม่จากหน้าสร้าง GUI', 'Or adjust speed in GUI Creator.'),
          ],
          snippet: extractSnippet(raw, line),
          autoFixable: true,
          fixDescription: tr(lang, `ปรับ ${cfgDef.durVar} เป็น 0.04 วินาที`, `Reset ${cfgDef.durVar} to 0.04s`),
        });
      }

      const alpha = mainCfg['$black_background_layer_alpha|default'];
      if (typeof alpha === 'number' && (alpha < 0 || alpha > 1)) {
        const line = findLineNumber(raw, '$black_background_layer_alpha');
        pushIssue({
          ruleId: 'ui-alpha-range',
          severity: 'warning',
          file: cfgDef.file,
          line,
          title: tr(lang, 'ค่าความทึบพื้นหลัง (alpha) อยู่นอกช่วง 0 ถึง 1', 'Background alpha out of 0–1 range'),
          explanation: tr(
            lang,
            `Minecraft JSON UI รับค่า alpha ระหว่าง 0.0 ถึง 1.0 เท่านั้น (พบค่า ${alpha})`,
            `Minecraft JSON UI expects alpha values between 0.0 and 1.0 (found ${alpha}).`,
          ),
          steps: [
            tr(lang, `เปิด ${cfgDef.file}`, `Open ${cfgDef.file}.`),
            tr(lang, 'ปรับ "$black_background_layer_alpha|default" ให้อยู่ในช่วง 0.0–1.0 เช่น 0.65', 'Clamp "$black_background_layer_alpha|default" within 0.0–1.0 (e.g. 0.65).'),
            tr(lang, 'บันทึกไฟล์และทดสอบใหม่', 'Save and test again.'),
          ],
          snippet: extractSnippet(raw, line),
          autoFixable: true,
          fixDescription: tr(lang, 'ปรับค่า $black_background_layer_alpha ให้อยู่ในช่วง 0.0–1.0', 'Clamp $black_background_layer_alpha to 0.0–1.0'),
        });
      }

      const gradColor = mainCfg[cfgDef.gradKey];
      if (
        Array.isArray(gradColor) &&
        (gradColor.length !== 4 ||
          gradColor.some((v) => typeof v !== 'number' || v < 0 || v > 1))
      ) {
        const line = findLineNumber(raw, cfgDef.gradVar);
        pushIssue({
          ruleId: 'ui-color-array',
          severity: 'error',
          file: cfgDef.file,
          line,
          title: tr(lang, 'ค่าสี RGBA ของ Gradient ไม่ถูกต้อง', 'Invalid RGBA gradient color array'),
          explanation: tr(
            lang,
            `ค่า ${cfgDef.gradVar} ต้องเป็นตัวเลข 4 ตัว [R, G, B, A] ในช่วง 0.0–1.0 (ไม่ใช่ 0–255)`,
            `${cfgDef.gradVar} must be 4 numbers [R, G, B, A] between 0.0 and 1.0 (not 0–255).`,
          ),
          steps: [
            tr(lang, `เปิด ${cfgDef.file}`, `Open ${cfgDef.file}.`),
            tr(lang, 'แปลงค่าสี RGB โดยหารด้วย 255 ให้เป็นทศนิยม 0.0–1.0', 'Divide RGB values by 255 to normalize them into 0.0–1.0.'),
            tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อให้ระบบแปลงค่าสีให้อัตโนมัติ', 'Or click "Fix All" to normalize automatically.'),
          ],
          snippet: extractSnippet(raw, line),
          autoFixable: true,
          fixDescription: tr(lang, `แปลงค่าสีใน ${cfgDef.file} เป็นช่วง 0.0–1.0`, `Normalize color values in ${cfgDef.file} to 0.0–1.0`),
        });
      }
    }
  }

  // 6. Validate sounds/sound_definitions.json and audio formats
  for (const relPath of files.keys()) {
    const ext = path.extname(relPath).toLowerCase();
    if (
      (ext === '.mp3' || ext === '.wav') &&
      (relPath.startsWith('sounds/') ||
        relPath.startsWith('nomedesu_res/nomedesu_music/') ||
        relPath.startsWith('betmc_res/betmc_music/'))
    ) {
      pushIssue({
        ruleId: 'sound-non-ogg',
        severity: 'error',
        file: relPath,
        line: 1,
        title: tr(lang, `ไฟล์เสียง ${path.basename(relPath)} ไม่ใช่ .ogg`, `Audio file ${path.basename(relPath)} is not .ogg`),
        explanation: tr(
          lang,
          'Minecraft Bedrock ไม่รองรับไฟล์ .mp3 หรือ .wav โดยตรง ต้องแปลงเป็น Ogg Vorbis (.ogg) ก่อน',
          'Minecraft Bedrock does not play raw .mp3 or .wav files. Convert to Ogg Vorbis (.ogg) first.',
        ),
        steps: [
          tr(lang, 'เปิดโหมดแต่งเพลงในแอป PEADDED', 'Open Music Editor or MCPE Music Studio in PEADDED.'),
          tr(lang, 'นำเข้าไฟล์เสียงนี้เพื่อให้ระบบแปลงเป็น .ogg อัตโนมัติ', 'Import this track so PEADDED converts it to .ogg automatically.'),
          tr(lang, `ลบไฟล์ ${relPath} ออกจากโฟลเดอร์โปรเจกต์เพื่อลดขนาดแพ็ก`, `Delete ${relPath} from the project folder to reduce pack size.`),
        ],
        autoFixable: false,
      });
    }
  }

  const soundDefs = parsedJsonFiles.get('sounds/sound_definitions.json');
  if (soundDefs) {
    const root =
      (soundDefs.data.sound_definitions as Record<string, unknown> | undefined) ??
      soundDefs.data;
    const raw = soundDefs.raw;

    for (const [soundId, def] of Object.entries(root)) {
      if (soundId === 'format_version' || !def || typeof def !== 'object') continue;
      const sounds = (def as { sounds?: unknown[] }).sounds;
      if (!Array.isArray(sounds)) continue;

      for (const item of sounds) {
        const soundName =
          typeof item === 'string'
            ? item
            : typeof (item as { name?: unknown })?.name === 'string'
              ? (item as { name: string }).name
              : '';
        if (!soundName) continue;
        const cleanName = normalizeRel(soundName).replace(/\.ogg$/i, '');
        const hasAudio =
          files.has(`${cleanName}.ogg`) ||
          files.has(`sounds/${cleanName}.ogg`) ||
          files.has(cleanName);

        if (!hasAudio) {
          const line = findLineNumber(raw, soundName);
          pushIssue({
            ruleId: 'sound-missing-file',
            severity: 'error',
            file: 'sounds/sound_definitions.json',
            line,
            title: tr(lang, `ไม่พบไฟล์เสียงสำหรับ ${soundId}`, `Missing audio file for ${soundId}`),
            explanation: tr(
              lang,
              `มีการระบุเสียง "${soundName}" แต่ไม่พบไฟล์ .ogg ในแพ็ก ทำให้เปิดเพลงแล้วไม่มีเสียง`,
              `Sound "${soundName}" is referenced, but no matching .ogg file exists in the pack.`,
            ),
            steps: [
              tr(lang, 'เปิดโหมดแต่งเพลงแล้วเลือกช่องเสียงที่ต้องการแทนที่', 'Open Music Editor and assign a track to this slot.'),
              tr(lang, `หรือวางไฟล์ .ogg ที่ตำแหน่ง ${cleanName}.ogg`, `Or place the .ogg file at ${cleanName}.ogg.`),
              tr(lang, 'กลับมาสแกนในตรวจเช็ค Error อีกครั้งเพื่อยืนยัน', 'Rescan in Error Checker to verify.'),
            ],
            snippet: extractSnippet(raw, line),
            autoFixable: false,
          });
        }

        if (
          typeof item === 'object' &&
          item !== null &&
          (soundId.includes('music') || cleanName.includes('music')) &&
          (item as { stream?: boolean }).stream !== true
        ) {
          const line = findLineNumber(raw, soundName);
          pushIssue({
            ruleId: 'sound-missing-stream',
            severity: 'warning',
            file: 'sounds/sound_definitions.json',
            line,
            title: tr(lang, `เพลง ${soundId} ยังไม่ได้เปิด stream: true`, `Music track ${soundId} missing stream: true`),
            explanation: tr(
              lang,
              'ไฟล์เพลงขนาดยาวที่ไม่ได้เปิด "stream": true จะถูกโหลดเข้า RAM ทั้งไฟล์ ทำให้เกมกินแรมสูงหรือกระตุก',
              'Long music files without "stream": true load completely into RAM, causing lag or memory spikes.',
            ),
            steps: [
              tr(lang, 'เปิดไฟล์ sounds/sound_definitions.json', 'Open sounds/sound_definitions.json.'),
              tr(lang, `เพิ่ม "stream": true และ "load_on_low_memory": true ในรายการ ${soundId}`, `Add "stream": true and "load_on_low_memory": true to ${soundId}.`),
              tr(lang, 'หรือกด "แก้ทั้งหมด" เพื่อให้ระบบเติมค่าให้อัตโนมัติ', 'Or click "Fix All" to enable streaming automatically.'),
            ],
            snippet: extractSnippet(raw, line),
            autoFixable: true,
            fixDescription: tr(lang, `เปิด stream: true ให้รายการเพลง ${soundId}`, `Enable stream: true for ${soundId}`),
          });
        }
      }
    }
  }

  // 7. Check custom UI texture references
  const checkedTextures = new Set<string>();
  const texRegex = /"texture"\s*:\s*"((?:nomedesu_res|nomedesu_background|betmc_res|betmc_background)\/[^"]+)"/g;
  for (const [relPath, parsed] of parsedJsonFiles.entries()) {
    let match: RegExpExecArray | null;
    texRegex.lastIndex = 0;
    while ((match = texRegex.exec(parsed.raw)) !== null) {
      const texPath = normalizeRel(match[1]);
      if (texPath.includes('$') || checkedTextures.has(`${relPath}:${texPath}`)) continue;
      checkedTextures.add(`${relPath}:${texPath}`);
      if (!hasFileWithAnyExt(files, texPath, ['.png', '.jpg', '.jpeg', '.tga', '.gif'])) {
        const line = findLineNumber(parsed.raw, texPath);
        pushIssue({
          ruleId: 'texture-missing',
          severity: 'warning',
          file: relPath,
          line,
          title: tr(lang, `ไม่พบไฟล์รูปภาพ: ${texPath}`, `Missing texture image: ${texPath}`),
          explanation: tr(
            lang,
            `ไฟล์ ${relPath} อ้างอิงรูป "${texPath}" แต่ไม่มีไฟล์รูปในแพ็ก ในเกมจะแสดงเป็นลายหมากรุกสีม่วง-ดำ`,
            `${relPath} references "${texPath}", which does not exist in the pack and renders as a pink/black checkerboard in-game.`,
          ),
          steps: [
            tr(lang, `เตรียมไฟล์รูป .png แล้ววางไว้ที่ ${texPath}.png`, `Place a PNG image at ${texPath}.png.`),
            tr(lang, 'หรือเปลี่ยนพาธในไฟล์ JSON ให้ตรงกับชื่อรูปที่มีอยู่จริง', 'Or update the JSON texture path to an existing file.'),
            tr(lang, 'หากสร้างจากหน้าสร้าง GUI ให้กดบันทึกโปรเจกต์ใหม่เพื่อสร้างไฟล์รูปครบชุด', 'If created with GUI Creator, re-save the project to regenerate textures.'),
          ],
          snippet: extractSnippet(parsed.raw, line),
          autoFixable: false,
        });
      }
    }
  }

  const order = { error: 0, warning: 1, info: 2 };
  issues.sort((a, b) => order[a.severity] - order[b.severity] || a.file.localeCompare(b.file));

  return {
    targetPath,
    targetLabel: label || path.basename(targetPath),
    scannedFiles: files.size,
    scannedAt: Date.now(),
    isArchive,
    issues,
  };
}
