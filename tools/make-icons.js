// Gerador de ícones PNG (pixel-art) sem dependências — usa zlib do Node.
// Gera icons/icon-192.png e icons/icon-512.png a partir de um buffer de pixels.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return (~c) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  // scanlines: filter byte 0 + pixels
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function makeIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
  };
  const s = size / 64; // escala do design 64x64
  const px = (x, y) => { set(Math.floor(x * s), Math.floor(y * s), ...args); };
  // bg
  for (let i = 0; i < size * size; i++) { buf[i * 4] = 10; buf[i * 4 + 1] = 8; buf[i * 4 + 2] = 6; buf[i * 4 + 3] = 255; }
  // helpers de bloco
  const rect = (x, y, w, h, col) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(Math.floor((x + i) * s), Math.floor((y + j) * s), col[0], col[1], col[2]); };
  const GOLD = [232, 201, 122], GOLD2 = [201, 168, 76], RED = [192, 57, 43], YEL = [255, 221, 0], DARK = [10, 8, 6];
  // monster eye bands
  rect(10, 20, 14, 10, RED);
  rect(40, 20, 14, 10, RED);
  rect(10, 30, 44, 6, RED);
  rect(13, 23, 3, 3, YEL);
  rect(44, 23, 3, 3, YEL);
  // sword
  rect(30, 6, 4, 26, GOLD);
  rect(31, 7, 2, 24, GOLD2);
  rect(26, 32, 12, 3, GOLD);
  rect(28, 35, 8, 3, GOLD2);
  rect(30, 38, 4, 12, GOLD);
  rect(30, 50, 4, 4, GOLD2);
  return encodePNG(size, size, buf);
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), makeIcon(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), makeIcon(512));
console.log('Ícones PNG gerados: icon-192.png, icon-512.png');
