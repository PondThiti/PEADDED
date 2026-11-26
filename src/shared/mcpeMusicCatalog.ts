import type { BilingualText } from './i18n';

export type McpeMusicCategory =
  | 'menu'
  | 'overworld'
  | 'biomes'
  | 'creative'
  | 'underwater'
  | 'nether'
  | 'end'
  | 'discs'
  | 'custom';

export interface McpeMusicSlotDef {
  id: string;
  title: BilingualText;
  subtitle: BilingualText;
  category: McpeMusicCategory;
  soundCategory: 'music' | 'record';
}

export const MCPE_MUSIC_CATEGORIES: Array<{
  id: McpeMusicCategory | 'all' | 'replaced';
  label: BilingualText;
}> = [
  { id: 'all', label: { th: 'ทั้งหมด', en: 'All' } },
  { id: 'replaced', label: { th: 'แทนที่แล้ว', en: 'Replaced' } },
  { id: 'menu', label: { th: 'หน้าเมนู', en: 'Menu' } },
  { id: 'overworld', label: { th: 'โอเวอร์เวิลด์', en: 'Overworld' } },
  { id: 'biomes', label: { th: 'ไบโอม', en: 'Biomes' } },
  { id: 'creative', label: { th: 'ครีเอทีฟ', en: 'Creative' } },
  { id: 'underwater', label: { th: 'ใต้น้ำ', en: 'Underwater' } },
  { id: 'nether', label: { th: 'เนเธอร์', en: 'Nether' } },
  { id: 'end', label: { th: 'ดิเอนด์', en: 'The End' } },
  { id: 'discs', label: { th: 'แผ่นเสียง', en: 'Music Discs' } },
];

export const MCPE_MUSIC_CATALOG: McpeMusicSlotDef[] = [
  // Menu
  {
    id: 'music.menu',
    title: { th: 'เพลงหน้าเมนูหลัก', en: 'Main Menu Music' },
    subtitle: {
      th: 'music.menu · เล่นตอนอยู่หน้าแรกและหน้าเลือกโลก',
      en: 'music.menu · Plays on Start & World Select screens',
    },
    category: 'menu',
    soundCategory: 'music',
  },

  // Overworld General
  {
    id: 'music.game',
    title: { th: 'เพลงพื้นหลังทั่วไป (โอเวอร์เวิลด์)', en: 'Overworld Survival Music' },
    subtitle: {
      th: 'music.game · แทนที่เพลงหลักระหว่างเล่นในโอเวอร์เวิลด์',
      en: 'music.game · Replaces main Overworld background tracks',
    },
    category: 'overworld',
    soundCategory: 'music',
  },

  // Biomes
  {
    id: 'music.game.meadow',
    title: { th: 'ทุ่งหญ้าบนเขา (Meadow)', en: 'Meadow' },
    subtitle: { th: 'music.game.meadow', en: 'music.game.meadow' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.cherry_grove',
    title: { th: 'ป่าซากุระ (Cherry Grove)', en: 'Cherry Grove' },
    subtitle: { th: 'music.game.cherry_grove', en: 'music.game.cherry_grove' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.lush_caves',
    title: { th: 'ถ้ำเขียวชอุ่ม (Lush Caves)', en: 'Lush Caves' },
    subtitle: { th: 'music.game.lush_caves', en: 'music.game.lush_caves' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.deep_dark',
    title: { th: 'ถ้ำมืดลึก (Deep Dark)', en: 'Deep Dark' },
    subtitle: { th: 'music.game.deep_dark', en: 'music.game.deep_dark' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.dripstone_caves',
    title: { th: 'ถ้ำหินงอกหินย้อย (Dripstone Caves)', en: 'Dripstone Caves' },
    subtitle: { th: 'music.game.dripstone_caves', en: 'music.game.dripstone_caves' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.frozen_peaks',
    title: { th: 'ยอดเขาน้ำแข็ง (Frozen Peaks)', en: 'Frozen Peaks' },
    subtitle: { th: 'music.game.frozen_peaks', en: 'music.game.frozen_peaks' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.snowy_slopes',
    title: { th: 'ลาดเขาหิมะ (Snowy Slopes)', en: 'Snowy Slopes' },
    subtitle: { th: 'music.game.snowy_slopes', en: 'music.game.snowy_slopes' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.jagged_peaks',
    title: { th: 'ยอดเขาแหลม (Jagged Peaks)', en: 'Jagged Peaks' },
    subtitle: { th: 'music.game.jagged_peaks', en: 'music.game.jagged_peaks' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.stony_peaks',
    title: { th: 'ยอดเขาหิน (Stony Peaks)', en: 'Stony Peaks' },
    subtitle: { th: 'music.game.stony_peaks', en: 'music.game.stony_peaks' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.grove',
    title: { th: 'ป่าสนหิมะ (Grove)', en: 'Grove' },
    subtitle: { th: 'music.game.grove', en: 'music.game.grove' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.swamp_music',
    title: { th: 'หนองน้ำ / ป่าชายเลน (Swamp)', en: 'Swamp & Mangrove' },
    subtitle: { th: 'music.game.swamp_music', en: 'music.game.swamp_music' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.jungle_edge',
    title: { th: 'ป่าดงดิบ (Jungle)', en: 'Jungle' },
    subtitle: { th: 'music.game.jungle_edge', en: 'music.game.jungle_edge' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.desert',
    title: { th: 'ทะเลทราย (Desert)', en: 'Desert' },
    subtitle: { th: 'music.game.desert', en: 'music.game.desert' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.badlands',
    title: { th: 'ดินแดนแบดแลนด์ (Badlands)', en: 'Badlands' },
    subtitle: { th: 'music.game.badlands', en: 'music.game.badlands' },
    category: 'biomes',
    soundCategory: 'music',
  },
  {
    id: 'music.game.flower_forest',
    title: { th: 'ป่าดอกไม้ (Flower Forest)', en: 'Flower Forest' },
    subtitle: { th: 'music.game.flower_forest', en: 'music.game.flower_forest' },
    category: 'biomes',
    soundCategory: 'music',
  },

  // Creative
  {
    id: 'music.game.creative',
    title: { th: 'เพลงโหมดครีเอทีฟ', en: 'Creative Mode Music' },
    subtitle: {
      th: 'music.game.creative · เล่นเฉพาะตอนอยู่โหมดครีเอทีฟ',
      en: 'music.game.creative · Plays while in Creative mode',
    },
    category: 'creative',
    soundCategory: 'music',
  },

  // Underwater
  {
    id: 'music.game.water',
    title: { th: 'เพลงใต้น้ำ', en: 'Underwater Music' },
    subtitle: {
      th: 'music.game.water · Axolotl / Dragon Fish / Shuniji',
      en: 'music.game.water · Axolotl / Dragon Fish / Shuniji',
    },
    category: 'underwater',
    soundCategory: 'music',
  },

  // Nether
  {
    id: 'music.game.nether',
    title: { th: 'เนเธอร์ทั่วไป', en: 'Nether General' },
    subtitle: { th: 'music.game.nether', en: 'music.game.nether' },
    category: 'nether',
    soundCategory: 'music',
  },
  {
    id: 'music.game.nether_wastes',
    title: { th: 'ทุ่งร้างเนเธอร์ (Nether Wastes)', en: 'Nether Wastes' },
    subtitle: { th: 'music.game.nether_wastes', en: 'music.game.nether_wastes' },
    category: 'nether',
    soundCategory: 'music',
  },
  {
    id: 'music.game.crimson_forest',
    title: { th: 'ป่าสีแดงเข้ม (Crimson Forest)', en: 'Crimson Forest' },
    subtitle: { th: 'music.game.crimson_forest', en: 'music.game.crimson_forest' },
    category: 'nether',
    soundCategory: 'music',
  },
  {
    id: 'music.game.warped_forest',
    title: { th: 'ป่าบิดเบี้ยว (Warped Forest)', en: 'Warped Forest' },
    subtitle: { th: 'music.game.warped_forest', en: 'music.game.warped_forest' },
    category: 'nether',
    soundCategory: 'music',
  },
  {
    id: 'music.game.soulsand_valley',
    title: { th: 'หุบเขาทรายวิญญาณ (Soul Sand Valley)', en: 'Soul Sand Valley' },
    subtitle: { th: 'music.game.soulsand_valley', en: 'music.game.soulsand_valley' },
    category: 'nether',
    soundCategory: 'music',
  },
  {
    id: 'music.game.basalt_deltas',
    title: { th: 'สามเหลี่ยมหินบะซอลต์ (Basalt Deltas)', en: 'Basalt Deltas' },
    subtitle: { th: 'music.game.basalt_deltas', en: 'music.game.basalt_deltas' },
    category: 'nether',
    soundCategory: 'music',
  },

  // End & Credits
  {
    id: 'music.game.end',
    title: { th: 'มิติ The End', en: 'The End Dimension' },
    subtitle: { th: 'music.game.end', en: 'music.game.end' },
    category: 'end',
    soundCategory: 'music',
  },
  {
    id: 'music.game.endboss',
    title: { th: 'สู้บอสมังกร Ender Dragon', en: 'Ender Dragon Boss Fight' },
    subtitle: {
      th: 'music.game.endboss · เล่นระหว่างสู้มังกร',
      en: 'music.game.endboss · Plays during Ender Dragon battle',
    },
    category: 'end',
    soundCategory: 'music',
  },
  {
    id: 'music.game.credits',
    title: { th: 'เพลงเครดิตท้ายเกม', en: 'End Credits / Poem' },
    subtitle: {
      th: 'music.game.credits · เล่นหลังจบเกม',
      en: 'music.game.credits · Plays during End Credits',
    },
    category: 'end',
    soundCategory: 'music',
  },

  // Music Discs (Jukebox)
  { id: 'record.13', title: { th: 'แผ่นเสียง 13', en: 'Music Disc: 13' }, subtitle: { th: 'record.13 · C418', en: 'record.13 · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.cat', title: { th: 'แผ่นเสียง Cat', en: 'Music Disc: Cat' }, subtitle: { th: 'record.cat · C418', en: 'record.cat · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.blocks', title: { th: 'แผ่นเสียง Blocks', en: 'Music Disc: Blocks' }, subtitle: { th: 'record.blocks · C418', en: 'record.blocks · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.chirp', title: { th: 'แผ่นเสียง Chirp', en: 'Music Disc: Chirp' }, subtitle: { th: 'record.chirp · C418', en: 'record.chirp · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.far', title: { th: 'แผ่นเสียง Far', en: 'Music Disc: Far' }, subtitle: { th: 'record.far · C418', en: 'record.far · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.mall', title: { th: 'แผ่นเสียง Mall', en: 'Music Disc: Mall' }, subtitle: { th: 'record.mall · C418', en: 'record.mall · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.mellohi', title: { th: 'แผ่นเสียง Mellohi', en: 'Music Disc: Mellohi' }, subtitle: { th: 'record.mellohi · C418', en: 'record.mellohi · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.stal', title: { th: 'แผ่นเสียง Stal', en: 'Music Disc: Stal' }, subtitle: { th: 'record.stal · C418', en: 'record.stal · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.strad', title: { th: 'แผ่นเสียง Strad', en: 'Music Disc: Strad' }, subtitle: { th: 'record.strad · C418', en: 'record.strad · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.ward', title: { th: 'แผ่นเสียง Ward', en: 'Music Disc: Ward' }, subtitle: { th: 'record.ward · C418', en: 'record.ward · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.11', title: { th: 'แผ่นเสียง 11', en: 'Music Disc: 11' }, subtitle: { th: 'record.11 · C418', en: 'record.11 · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.wait', title: { th: 'แผ่นเสียง Wait', en: 'Music Disc: Wait' }, subtitle: { th: 'record.wait · C418', en: 'record.wait · C418' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.pigstep', title: { th: 'แผ่นเสียง Pigstep', en: 'Music Disc: Pigstep' }, subtitle: { th: 'record.pigstep · Lena Raine', en: 'record.pigstep · Lena Raine' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.otherside', title: { th: 'แผ่นเสียง Otherside', en: 'Music Disc: Otherside' }, subtitle: { th: 'record.otherside · Lena Raine', en: 'record.otherside · Lena Raine' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.5', title: { th: 'แผ่นเสียง 5', en: 'Music Disc: 5' }, subtitle: { th: 'record.5 · Samuel Åberg', en: 'record.5 · Samuel Åberg' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.relic', title: { th: 'แผ่นเสียง Relic', en: 'Music Disc: Relic' }, subtitle: { th: 'record.relic · Aaron Cherof', en: 'record.relic · Aaron Cherof' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.creator', title: { th: 'แผ่นเสียง Creator', en: 'Music Disc: Creator' }, subtitle: { th: 'record.creator · Lena Raine', en: 'record.creator · Lena Raine' }, category: 'discs', soundCategory: 'record' },
  {
    id: 'record.creator_music_box',
    title: { th: 'แผ่นเสียง Creator (กล่องดนตรี)', en: 'Music Disc: Creator (Music Box)' },
    subtitle: { th: 'record.creator_music_box · Lena Raine', en: 'record.creator_music_box · Lena Raine' },
    category: 'discs',
    soundCategory: 'record',
  },
  { id: 'record.precipice', title: { th: 'แผ่นเสียง Precipice', en: 'Music Disc: Precipice' }, subtitle: { th: 'record.precipice · Aaron Cherof', en: 'record.precipice · Aaron Cherof' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.tears', title: { th: 'แผ่นเสียง Tears', en: 'Music Disc: Tears' }, subtitle: { th: 'record.tears · Amos Roddy', en: 'record.tears · Amos Roddy' }, category: 'discs', soundCategory: 'record' },
  { id: 'record.lava_chicken', title: { th: 'แผ่นเสียง Lava Chicken', en: 'Music Disc: Lava Chicken' }, subtitle: { th: 'record.lava_chicken · Hyper Potions', en: 'record.lava_chicken · Hyper Potions' }, category: 'discs', soundCategory: 'record' },
];
