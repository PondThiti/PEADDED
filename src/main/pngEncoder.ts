import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

export function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function encodePngRgba(width: number, height: number, rgba: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    raw[rowOut] = 0;
    const rowIn = y * stride;
    raw.set(rgba.subarray(rowIn, rowIn + stride), rowOut + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(normalized, 16);
  if (Number.isNaN(num)) return [59, 130, 246];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function createSolidPng(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a: number,
): Buffer {
  const buf = new Uint8Array(width * height * 4);
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  }
  return encodePngRgba(width, height, buf);
}

export type RgbaTuple = [number, number, number, number];

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function blendPixel(
  buf: Uint8Array,
  idx: number,
  r: number,
  g: number,
  b: number,
  a: number,
): void {
  const sa = Math.max(0, Math.min(1, a / 255));
  if (sa <= 0) return;
  const da = buf[idx + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  buf[idx] = clampByte((r * sa + buf[idx] * da * (1 - sa)) / outA);
  buf[idx + 1] = clampByte((g * sa + buf[idx + 1] * da * (1 - sa)) / outA);
  buf[idx + 2] = clampByte((b * sa + buf[idx + 2] * da * (1 - sa)) / outA);
  buf[idx + 3] = clampByte(outA * 255);
}

export interface NineSlicePngOptions {
  size?: number;
  fill: RgbaTuple;
  border: RgbaTuple;
  borderWidth?: number;
  topSheenAlpha?: number;
  bottomShadeAlpha?: number;
  leftAccentBar?: RgbaTuple;
  cornerCut?: number;
}

/**
 * Generates a crisp 16x16 (default) rounded 9-slice UI texture for Bedrock JSON UI.
 * Pair with { "base_size": [16, 16], "nineslice_size": 4 }.
 */
export function createRoundedNineSlicePng(opts: NineSlicePngOptions): Buffer {
  const size = opts.size ?? 16;
  const bw = opts.borderWidth ?? 1;
  const corner = opts.cornerCut ?? 1;
  const buf = new Uint8Array(size * size * 4);

  const isCutCorner = (x: number, y: number): boolean => {
    if (corner <= 0) return false;
    const dx = Math.min(x, size - 1 - x);
    const dy = Math.min(y, size - 1 - y);
    return dx + dy < corner;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (isCutCorner(x, y)) continue;
      const idx = (y * size + x) * 4;
      const distEdge = Math.min(x, y, size - 1 - x, size - 1 - y);
      const isCornerBorder =
        corner > 0 &&
        Math.min(x, size - 1 - x) + Math.min(y, size - 1 - y) === corner;

      if (distEdge < bw || isCornerBorder) {
        buf[idx] = clampByte(opts.border[0]);
        buf[idx + 1] = clampByte(opts.border[1]);
        buf[idx + 2] = clampByte(opts.border[2]);
        buf[idx + 3] = clampByte(opts.border[3]);
      } else {
        buf[idx] = clampByte(opts.fill[0]);
        buf[idx + 1] = clampByte(opts.fill[1]);
        buf[idx + 2] = clampByte(opts.fill[2]);
        buf[idx + 3] = clampByte(opts.fill[3]);

        // Subtle top bevel highlight
        if (opts.topSheenAlpha && y === bw) {
          blendPixel(buf, idx, 255, 255, 255, opts.topSheenAlpha * 255);
        }
        // Subtle bottom bevel depth (like Solo Leveling 3D-beveled buttons)
        if (opts.bottomShadeAlpha && y >= size - bw - 2) {
          const factor = y === size - bw - 1 ? 1 : 0.45;
          blendPixel(buf, idx, 0, 0, 0, opts.bottomShadeAlpha * factor * 255);
        }
        // Optional sleek left accent bar inside border
        if (opts.leftAccentBar && x >= bw && x < bw + 2) {
          blendPixel(
            buf,
            idx,
            opts.leftAccentBar[0],
            opts.leftAccentBar[1],
            opts.leftAccentBar[2],
            opts.leftAccentBar[3],
          );
        }
      }
    }
  }

  return encodePngRgba(size, size, buf);
}

/**
 * Generates a transparent 16x16 border frame PNG for focus/selection borders.
 */
export function createBorderFramePng(border: RgbaTuple, thickness = 1, size = 16): Buffer {
  const buf = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.min(x, y, size - 1 - x, size - 1 - y);
      if (dist < thickness) {
        const idx = (y * size + x) * 4;
        buf[idx] = clampByte(border[0]);
        buf[idx + 1] = clampByte(border[1]);
        buf[idx + 2] = clampByte(border[2]);
        buf[idx + 3] = clampByte(border[3]);
      }
    }
  }
  return encodePngRgba(size, size, buf);
}

/**
 * Generates a crisp 24x24 selected hotbar slot texture tinted with accent color.
 */
export function createHotbarSelectorPng(accentHex: string): Buffer {
  const size = 24;
  const [ar, ag, ab] = hexToRgb(accentHex);
  const buf = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.min(x, y, size - 1 - x, size - 1 - y);
      const idx = (y * size + x) * 4;
      if (dist === 0) {
        buf[idx] = ar;
        buf[idx + 1] = ag;
        buf[idx + 2] = ab;
        buf[idx + 3] = 245;
      } else if (dist === 1) {
        buf[idx] = clampByte(ar * 0.65 + 255 * 0.35);
        buf[idx + 1] = clampByte(ag * 0.65 + 255 * 0.35);
        buf[idx + 2] = clampByte(ab * 0.65 + 255 * 0.35);
        buf[idx + 3] = 235;
      } else if (dist === 2) {
        buf[idx] = ar;
        buf[idx + 1] = ag;
        buf[idx + 2] = ab;
        buf[idx + 3] = 65;
      }
    }
  }
  return encodePngRgba(size, size, buf);
}

const ICON_BITMAPS_16: Record<string, string[]> = {
  play: [
    '................',
    '....##..........',
    '....####........',
    '....######......',
    '....########....',
    '....##########..',
    '....###########.',
    '....############',
    '....############',
    '....###########.',
    '....##########..',
    '....########....',
    '....######......',
    '....####........',
    '....##..........',
    '................',
  ],
  settings: [
    '......####......',
    '......####......',
    '..##..####..##..',
    '.##############.',
    '..############..',
    '...###....###...',
    '####........####',
    '####........####',
    '####........####',
    '####........####',
    '...###....###...',
    '..############..',
    '.##############.',
    '..##..####..##..',
    '......####......',
    '......####......',
  ],
  store: [
    '.....######.....',
    '....##....##....',
    '....##....##....',
    '..############..',
    '..############..',
    '.###..####..###.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '..############..',
    '................',
    '................',
  ],
  skin: [
    '.....######.....',
    '....########....',
    '....########....',
    '....########....',
    '....########....',
    '.....######.....',
    '................',
    '...##########...',
    '..############..',
    '..##.######.##..',
    '..##.######.##..',
    '..##.######.##..',
    '.....######.....',
    '.....##..##.....',
    '.....##..##.....',
    '.....##..##.....',
  ],
  achievements: [
    '....########....',
    '..############..',
    '.##.########.##.',
    '.##.########.##.',
    '.##.########.##.',
    '..############..',
    '...##########...',
    '.....######.....',
    '......####......',
    '......####......',
    '......####......',
    '.....######.....',
    '...##########...',
    '..############..',
    '..############..',
    '................',
  ],
  create: [
    '................',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '.##############.',
    '.##############.',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '................',
  ],
  friends: [
    '................',
    '...###....###...',
    '..#####..#####..',
    '..#####..#####..',
    '...###....###...',
    '................',
    '..#####..#####..',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '..####....####..',
    '................',
    '................',
    '................',
  ],
  servers: [
    '................',
    '.##############.',
    '.##..##########.',
    '.##############.',
    '................',
    '.##############.',
    '.##..##########.',
    '.##############.',
    '................',
    '.##############.',
    '.##..##########.',
    '.##############.',
    '................',
    '......####......',
    '...##########...',
    '................',
  ],
  resume: [
    '................',
    '....##..........',
    '....####........',
    '....######......',
    '....########....',
    '....##########..',
    '....###########.',
    '....############',
    '....############',
    '....###########.',
    '....##########..',
    '....########....',
    '....######......',
    '....####........',
    '....##..........',
    '................',
  ],
  quit: [
    '.########.......',
    '.########.......',
    '.##.............',
    '.##......##.....',
    '.##......####...',
    '.##......######.',
    '.##..###########',
    '.##..###########',
    '.##..###########',
    '.##......######.',
    '.##......####...',
    '.##......##.....',
    '.##.............',
    '.########.......',
    '.########.......',
    '................',
  ],
  exit: [
    '.########.......',
    '.########.......',
    '.##.............',
    '.##......##.....',
    '.##......####...',
    '.##......######.',
    '.##..###########',
    '.##..###########',
    '.##..###########',
    '.##......######.',
    '.##......####...',
    '.##......##.....',
    '.##.............',
    '.########.......',
    '.########.......',
    '................',
  ],
  respawn: [
    '....########....',
    '..############..',
    '.####......####.',
    '.###........###.',
    '.##..........##.',
    '.##..........##.',
    '.............##.',
    '....####....###.',
    '...#####...####.',
    '..######..####..',
    '.############...',
    '..##########....',
    '....######......',
    '................',
    '................',
    '................',
  ],
  menu: [
    '................',
    '.......##.......',
    '......####......',
    '.....######.....',
    '....########....',
    '...##########...',
    '..############..',
    '.##############.',
    '...##########...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '................',
    '................',
  ],
  back: [
    '................',
    '.......##.......',
    '......###.......',
    '.....####.......',
    '....#####.......',
    '...######.......',
    '..##############',
    '.###############',
    '.###############',
    '..##############',
    '...######.......',
    '....#####.......',
    '.....####.......',
    '......###.......',
    '.......##.......',
    '................',
  ],
  invite: [
    '................',
    '................',
    '.##############.',
    '.###........###.',
    '.####......####.',
    '.##.##....##.##.',
    '.##..##..##..##.',
    '.##...####...##.',
    '.##....##....##.',
    '.##..........##.',
    '.##..........##.',
    '.##..........##.',
    '.##############.',
    '................',
    '................',
    '................',
  ],
  help: [
    '....########....',
    '...##########...',
    '..###......###..',
    '..##........##..',
    '...........###..',
    '.........####...',
    '........####....',
    '.......###......',
    '.......##.......',
    '.......##.......',
    '................',
    '.......##.......',
    '.......##.......',
    '................',
    '................',
    '................',
  ],
  chevron: [
    '................',
    '................',
    '.....##.........',
    '.....###........',
    '......###.......',
    '.......###......',
    '........###.....',
    '.........###....',
    '.........###....',
    '........###.....',
    '.......###......',
    '......###.......',
    '.....###........',
    '.....##.........',
    '................',
    '................',
  ],
  compass: [
    '.......##.......',
    '......####......',
    '.....######.....',
    '....###..###....',
    '...###....###...',
    '..###..##..###..',
    '.###..####..###.',
    '###..######..###',
    '###..######..###',
    '.###..####..###.',
    '..###..##..###..',
    '...###....###...',
    '....###..###....',
    '.....######.....',
    '......####......',
    '.......##.......',
  ],
};

/**
 * Generates a crisp 16x16 pure-white PNG UI icon (tinted dynamically by Bedrock via "color").
 */
export function createUiIconPng(iconId: string): Buffer {
  const rows = ICON_BITMAPS_16[iconId] || ICON_BITMAPS_16.play;
  const size = 16;
  const buf = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const row = rows[y] || '';
    for (let x = 0; x < size; x++) {
      if (row[x] === '#') {
        const idx = (y * size + x) * 4;
        buf[idx] = 255;
        buf[idx + 1] = 255;
        buf[idx + 2] = 255;
        buf[idx + 3] = 255;
      }
    }
  }
  return encodePngRgba(size, size, buf);
}
