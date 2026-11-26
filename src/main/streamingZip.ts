import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { crc32 } from './pngEncoder';

const PRECOMPRESSED_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.ogg',
  '.mp3',
  '.fsb',
  '.zip',
  '.mcpack',
  '.mcaddon',
  '.woff2',
]);

interface CentralEntry {
  nameBuf: Buffer;
  crc: number;
  method: number;
  compSize: number;
  uncompSize: number;
  localOffset: number;
  dosTime: number;
  dosDate: number;
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Low-memory, standards-compliant ZIP / .mcpack writer.
 * Streams each entry directly to disk so even multi-hundred-MB full packs stay responsive.
 */
export class StreamingZipWriter {
  private fd: number;
  private offset = 0;
  private entries: CentralEntry[] = [];
  private closed = false;
  private readonly outputPath: string;
  private readonly dosTime: number;
  private readonly dosDate: number;

  constructor(outputPath: string) {
    this.outputPath = outputPath;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    this.fd = fs.openSync(outputPath, 'w');
    const now = toDosTimeDate(new Date());
    this.dosTime = now.dosTime;
    this.dosDate = now.dosDate;
  }

  private writeBuf(buf: Buffer): void {
    let written = 0;
    while (written < buf.length) {
      written += fs.writeSync(this.fd, buf, written, buf.length - written);
    }
    this.offset += buf.length;
  }

  addBuffer(entryPath: string, data: Buffer): void {
    if (this.closed) throw new Error('Zip writer already closed');
    const cleanPath = entryPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleanPath) return;

    const nameBuf = Buffer.from(cleanPath, 'utf8');
    const ext = path.extname(cleanPath).toLowerCase();
    const uncompSize = data.length;
    const crc = crc32(data);

    let method = 0; // STORE
    let payload = data;

    if (!PRECOMPRESSED_EXTS.has(ext) && uncompSize >= 64) {
      const deflated = zlib.deflateRawSync(data, { level: 6 });
      if (deflated.length < uncompSize) {
        method = 8; // DEFLATE
        payload = deflated;
      }
    }

    const compSize = payload.length;
    const localOffset = this.offset;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8); // Compression method
    localHeader.writeUInt16LE(this.dosTime, 10);
    localHeader.writeUInt16LE(this.dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compSize, 18);
    localHeader.writeUInt32LE(uncompSize, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra field length

    this.writeBuf(localHeader);
    this.writeBuf(nameBuf);
    this.writeBuf(payload);

    this.entries.push({
      nameBuf,
      crc,
      method,
      compSize,
      uncompSize,
      localOffset,
      dosTime: this.dosTime,
      dosDate: this.dosDate,
    });
  }

  finish(): { entryCount: number; totalBytes: number } {
    if (this.closed) {
      return { entryCount: this.entries.length, totalBytes: this.offset };
    }

    const cdStart = this.offset;

    for (const e of this.entries) {
      const cdHeader = Buffer.alloc(46);
      cdHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
      cdHeader.writeUInt16LE(20, 4); // Version made by
      cdHeader.writeUInt16LE(20, 6); // Version needed
      cdHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
      cdHeader.writeUInt16LE(e.method, 10);
      cdHeader.writeUInt16LE(e.dosTime, 12);
      cdHeader.writeUInt16LE(e.dosDate, 14);
      cdHeader.writeUInt32LE(e.crc, 16);
      cdHeader.writeUInt32LE(e.compSize, 20);
      cdHeader.writeUInt32LE(e.uncompSize, 24);
      cdHeader.writeUInt16LE(e.nameBuf.length, 28);
      cdHeader.writeUInt16LE(0, 30); // Extra length
      cdHeader.writeUInt16LE(0, 32); // Comment length
      cdHeader.writeUInt16LE(0, 34); // Disk number start
      cdHeader.writeUInt16LE(0, 36); // Internal attributes
      cdHeader.writeUInt32LE(0, 38); // External attributes
      cdHeader.writeUInt32LE(e.localOffset, 42);

      this.writeBuf(cdHeader);
      this.writeBuf(e.nameBuf);
    }

    const cdSize = this.offset - cdStart;

    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
    eocd.writeUInt16LE(0, 4); // Disk number
    eocd.writeUInt16LE(0, 6); // Disk with CD
    eocd.writeUInt16LE(this.entries.length & 0xffff, 8);
    eocd.writeUInt16LE(this.entries.length & 0xffff, 10);
    eocd.writeUInt32LE(cdSize, 12);
    eocd.writeUInt32LE(cdStart, 16);
    eocd.writeUInt16LE(0, 20); // Comment length

    this.writeBuf(eocd);

    fs.closeSync(this.fd);
    this.closed = true;
    return { entryCount: this.entries.length, totalBytes: this.offset };
  }

  abort(): void {
    if (!this.closed) {
      try {
        fs.closeSync(this.fd);
      } catch {
        // ignore
      }
      this.closed = true;
    }
    try {
      if (fs.existsSync(this.outputPath)) fs.unlinkSync(this.outputPath);
    } catch {
      // ignore
    }
  }
}
