import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Zero-dependency pure-Node PNG encoder generating high-contrast PWA icons
// matching public/icon.svg (180x180 apple-touch-icon, 192x192, 512x512, and 512x512 maskable)

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdfRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - r;
}

function sdfCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

function blendPixel(buf, idx, r, g, b, alpha) {
  if (alpha <= 0) return;
  const a = Math.min(1, Math.max(0, alpha));
  const inv = 1 - a;
  buf[idx] = Math.round(r * a + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * a + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * a + buf[idx + 2] * inv);
  buf[idx + 3] = Math.min(255, Math.round(255 * a + buf[idx + 3] * inv));
}

function renderIcon(size, { maskable = false, rounded = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  // Maskable icons scale artwork into central 74% safe zone with full-bleed background
  const scale = maskable ? 0.74 : 0.92;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;

      // Full-bleed cobalt brand gradient background
      const t = (u + v) * 0.5;
      const bgR = Math.round(37 + (29 - 37) * t);
      const bgG = Math.round(84 + (66 - 84) * t);
      const bgB = Math.round(199 + (158 - 199) * t);

      let bgAlpha = 1;
      if (rounded && !maskable) {
        const dBg = sdfRoundedRect(x + 0.5, y + 0.5, half, half, half, half, size * 0.22);
        bgAlpha = Math.max(0, Math.min(1, 0.5 - dBg));
      }

      rgba[idx] = bgR;
      rgba[idx + 1] = bgG;
      rgba[idx + 2] = bgB;
      rgba[idx + 3] = Math.round(255 * bgAlpha);

      if (bgAlpha <= 0) continue;

      // Map pixel into 512x512 virtual artwork coordinates centered with safe-zone scaling
      const ax = (x + 0.5 - half) / (size * scale) * 512 + 256;
      const ay = (y + 0.5 - half) / (size * scale) * 512 + 256;
      const pxScale = 512 / (size * scale);

      // Right soft-blue bubble (x: 196..404, y: 226..368)
      const dRight = sdfRoundedRect(ax, ay, 300, 297, 104, 71, 40);
      const aRight = Math.max(0, Math.min(1, 0.5 - dRight / pxScale));
      blendPixel(rgba, idx, 219, 234, 254, aRight);

      // 3 resonance dots inside right bubble
      const dotCenters = [
        [266, 297, [29, 66, 158]],
        [304, 297, [37, 84, 199]],
        [342, 297, [59, 130, 246]],
      ];
      for (const [cx, cy, [dr, dg, db]] of dotCenters) {
        const dDot = sdfCircle(ax, ay, cx, cy, 12);
        const aDot = Math.max(0, Math.min(1, 0.5 - dDot / pxScale));
        blendPixel(rgba, idx, dr, dg, db, aDot);
      }

      // Left crisp white bubble (x: 108..320, y: 136..284)
      const dLeft = sdfRoundedRect(ax, ay, 214, 210, 106, 74, 42);
      const aLeft = Math.max(0, Math.min(1, 0.5 - dLeft / pxScale));
      blendPixel(rgba, idx, 255, 255, 255, aLeft);

      // 4 resonance bars inside left bubble
      const bars = [
        [164, 210, 8, 12],
        [196, 210, 8, 30],
        [228, 210, 8, 18],
        [260, 210, 8, 24],
      ];
      for (const [bx, by, bhw, bhh] of bars) {
        const dBar = sdfRoundedRect(ax, ay, bx, by, bhw, bhh, 8);
        const aBar = Math.max(0, Math.min(1, 0.5 - dBar / pxScale));
        blendPixel(rgba, idx, 37, 84, 199, aBar);
      }
    }
  }

  return encodePNG(size, size, rgba);
}

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });

const targets = [
  { file: 'apple-touch-icon.png', size: 180, opts: { maskable: false, rounded: false } },
  { file: 'pwa-192x192.png', size: 192, opts: { maskable: false, rounded: true } },
  { file: 'pwa-512x512.png', size: 512, opts: { maskable: false, rounded: true } },
  { file: 'pwa-maskable-512x512.png', size: 512, opts: { maskable: true, rounded: false } },
];

for (const t of targets) {
  const outPath = path.join(publicDir, t.file);
  const png = renderIcon(t.size, t.opts);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${t.file} (${t.size}x${t.size}, ${png.length} bytes)`);
}
