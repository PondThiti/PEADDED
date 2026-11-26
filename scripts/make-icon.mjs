import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const svgBuffer = readFileSync('assets/icon.svg');

function renderPng(size) {
  const resvg = new Resvg(svgBuffer, {
    fitTo: { mode: 'width', value: size },
  });
  return Buffer.from(resvg.render().asPng());
}

mkdirSync('build', { recursive: true });

const png512 = renderPng(512);
writeFileSync('build/icon.png', png512);

const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map((size) => ({ size, data: renderPng(size) }));

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);

const dirEntries = [];
let offset = 6 + images.length * 16;

for (const img of images) {
  const entry = Buffer.alloc(16);
  entry[0] = img.size >= 256 ? 0 : img.size;
  entry[1] = img.size >= 256 ? 0 : img.size;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(img.data.length, 8);
  entry.writeUInt32LE(offset, 12);
  dirEntries.push(entry);
  offset += img.data.length;
}

const icoBuffer = Buffer.concat([header, ...dirEntries, ...images.map((i) => i.data)]);
writeFileSync('build/icon.ico', icoBuffer);

console.log(`Generated build/icon.png (${png512.length} bytes) and build/icon.ico (${icoBuffer.length} bytes)`);
