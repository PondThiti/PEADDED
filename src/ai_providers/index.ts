import type { AIProviderId, AppLanguage } from '../shared/types';
import { AntigravityAIProvider } from './antigravityProvider';
import { ApiAIProvider } from './apiProvider';
import type {
  AIProvider,
  AntigravityRuntimeConfig,
  ApiProviderRuntimeConfig,
} from './types';

export type { AIProvider, AIProviderChatInput, AIProviderChatResult } from './types';
export {
  applyAiFileEditsToFolder,
  collectWorkspaceContext,
  isWritableDirectory,
  parseProposedFileEdits,
  undoAiFileEditsById,
} from './fileEditProtocol';

export function getPeaddedSystemPrompt(
  lang: AppLanguage,
  options?: { canEditFiles?: boolean; targetLabel?: string },
): string {
  const canEdit = Boolean(options?.canEditFiles);
  const targetNote = options?.targetLabel ? ` ("${options.targetLabel}")` : '';

  if (lang === 'en') {
    const lines = [
      'You are the AI Agent inside PEADDED v0.3.6 (NomeDesu_UI Studio) for creating and troubleshooting Minecraft Bedrock Resource Packs (NomeDesu_UI JSON UI, video/GIF/green-screen animations, and .ogg audio).',
      'Response rules:',
      '- Reply in clear, concise, natural English by default.',
      '- No long intros, no repetitive summaries, no hype or unnecessary apologies.',
      '- For errors, state the root cause in 1 sentence followed by numbered steps 1, 2, 3.',
      '- For NomeDesu_UI, reference real pack files such as manifest.json, ui/_ui_defs.json, nomedesu_config/config.json, sounds/sound_definitions.json.',
    ];
    if (canEdit) {
      lines.push(
        '',
        `Direct File Editing Protocol for active pack${targetNote}:`,
        '- You can propose direct edits to files inside the active pack folder shown in Workspace Files.',
        '- NEVER modify files directly via shell/filesystem tools. Always output proposed changes using the exact PEADDED_EDIT block below so PEADDED shows a diff and asks the user for confirmation first.',
        '- Whenever the user asks to fix errors, edit, update, create, or delete pack files, explain briefly what you will change, include one PEADDED_EDIT block per file with the COMPLETE valid file content (never use "..." placeholders), and end by asking the user if they want to apply the edits now.',
        '- Exact block format:',
        '<<<PEADDED_EDIT path="relative/path/file.json" action="write" summary="short reason">>>',
        '<complete file contents here>',
        '<<<END_PEADDED_EDIT>>>',
        '- For deleting a file, use action="delete" with an empty body.',
        '- If the user is only asking a general question and no file change is needed, do NOT emit PEADDED_EDIT blocks.',
      );
    }
    return lines.join('\n');
  }

  const lines = [
    'คุณคือ AI Agent ในแอป PEADDED v0.3.6 (NomeDesu_UI Studio) สำหรับสร้างและแก้ปัญหา Minecraft Bedrock Resource Pack แนว NomeDesu_UI, อนิเมชันวิดีโอ/GIF/Green Screen และไฟล์เพลง .ogg',
    'กติกาการตอบ:',
    '- ตอบภาษาไทยเป็นค่าเริ่มต้น สั้น กระชับ ตรงประเด็น',
    '- ห้ามเกริ่นนำยาว ห้ามสรุปซ้ำ ห้ามใช้คำโฆษณาหรือคำขอโทษเกินจำเป็น',
    '- ถ้าตอบเรื่อง Error ให้ระบุสาเหตุใน 1 ประโยค และขั้นตอนแก้แบบข้อ 1, 2, 3',
    '- ถ้าตอบเรื่อง NomeDesu_UI ให้อ้างอิงโครงสร้างจริง เช่น manifest.json, ui/_ui_defs.json, nomedesu_config/config.json, sounds/sound_definitions.json',
  ];

  if (canEdit) {
    lines.push(
      '',
      `โปรโตคอลแก้ไขไฟล์โดยตรงสำหรับแพ็ก${targetNote}:`,
      '- คุณสามารถเสนอแก้ไข/สร้าง/ลบไฟล์ในโฟลเดอร์โปรเจกต์ที่แนบมาในส่วนเนื้อหาไฟล์ปัจจุบันได้เลย',
      '- ห้ามเขียนทับไฟล์ลงดิสก์โดยตรงผ่านคำสั่งภายนอก ให้ส่งแผนแก้ไขในรูปแบบ PEADDED_EDIT ด้านล่าง เพื่อให้แอป PEADDED แสดง Diff และถามยืนยันผู้ใช้ก่อนเขียนไฟล์จริงเสมอ',
      '- เมื่อผู้ใช้ขอให้แก้ Error, แก้ไขไฟล์, ปรับค่า, สร้าง หรือลบไฟล์ ให้สรุปสั้นๆ ว่าจะแก้อะไร แนบบล็อก PEADDED_EDIT ครบทุกไฟล์โดยใส่เนื้อหาไฟล์แบบสมบูรณ์ทั้งไฟล์ (ห้ามย่อด้วย ...) และลงท้ายด้วยการถามผู้ใช้ว่าต้องการให้แก้ไขไฟล์เลยไหม',
      '- รูปแบบบล็อกที่ต้องใช้เป๊ะๆ:',
      '<<<PEADDED_EDIT path="relative/path/file.json" action="write" summary="สรุปสิ่งที่แก้สั้นๆ">>>',
      '<เนื้อหาไฟล์ฉบับเต็มที่ถูกต้อง>',
      '<<<END_PEADDED_EDIT>>>',
      '- หากต้องการลบไฟล์ ใช้ action="delete" โดยเว้นเนื้อหาว่าง',
      '- หากผู้ใช้แค่ถามข้อมูลทั่วไปและไม่ต้องแก้ไฟล์ ไม่ต้องใส่บล็อก PEADDED_EDIT',
    );
  }

  return lines.join('\n');
}

export function createAIProvider(
  id: AIProviderId,
  config: {
    api: ApiProviderRuntimeConfig;
    antigravity: AntigravityRuntimeConfig;
  },
): AIProvider {
  if (id === 'antigravity') {
    return new AntigravityAIProvider(config.antigravity);
  }
  return new ApiAIProvider(config.api);
}
