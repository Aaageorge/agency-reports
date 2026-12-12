// Generates public/icons PNGs by rasterizing the PWA icon design.
// Pure Node (zlib only) — no external dependencies.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// ---------- PNG encoder ----------
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function encodePNG(width, height, rgb) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0; // filter none
    rgb.copy(raw, rowStart + 1, y * width * 3, (y + 1) * width * 3);
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- rasterizer ----------
const C0 = [0x3b, 0x82, 0xf6]; // #3b82f6
const C1 = [0x1d, 0x4e, 0xd8]; // #1d4ed8

function gradColor(x, y, size) {
  const t = (x / size + y / size) / 2;
  return [
    Math.round(C0[0] + (C1[0] - C0[0]) * t),
    Math.round(C0[1] + (C1[1] - C0[1]) * t),
    Math.round(C0[2] + (C1[2] - C0[2]) * t),
  ];
}

const inRoundedRect = (px, py, x, y, w, h, r) => {
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
};

const distToSeg = (px, py, x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.min(1, Math.max(0, t));
  const qx = x1 + t * dx, qy = y1 + t * dy;
  return Math.hypot(px - qx, py - qy);
};

// viewBox-space drawing; coords scaled by `scale` (supersample) and translated by (ox, oy)
function render(size, { maskable }) {
  const SS = 4; // supersample factor
  const W = size * SS;
  const img = Buffer.alloc(W * W * 3);
  const scale = W / 512;
  const contentScale = maskable ? 0.72 : 1;
  const offset = ((1 - contentScale) * 512) / 2; // centers the 0.72 group

  const map = (vx, vy) => [
    (vx * contentScale + offset) * scale,
    (vy * contentScale + offset) * scale,
  ];

  // geometry in viewBox coords
  const bgRadius = maskable ? 0 : 104;
  const line = [
    [128, 112],
    [128, 384],
    [400, 384],
  ];
  const bars = [
    [180, 268, 54, 86, 12],
    [258, 212, 54, 142, 12],
    [336, 156, 54, 198, 12],
  ];

  const pxPts = line.map(([x, y]) => map(x, y));
  const pxBars = bars.map(([x, y, w, h, r]) => {
    const [ax, ay] = map(x, y);
    const [bx, by] = map(x + w, y + h);
    return [ax, ay, bx, by, r * contentScale * scale];
  });
  const bgR = bgRadius * scale;
  const halfW = (30 / 2) * contentScale * scale;
  const pathAlpha = 0.95;

  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const px = x + 0.5, py = y + 0.5;
      let r, g, b;
      if (inRoundedRect(px, py, 0, 0, W, W, bgR)) {
        [r, g, b] = gradColor(px, py, W);
      } else {
        // transparent -> composite on white
        [r, g, b] = [255, 255, 255];
      }

      // white content
      let white = 0;
      for (const [x1, y1] of pxPts) {
        // distance to polyline
      }
      let dLine = Infinity;
      for (let i = 0; i < pxPts.length - 1; i++) {
        const [x1, y1] = pxPts[i];
        const [x2, y2] = pxPts[i + 1];
        dLine = Math.min(dLine, distToSeg(px, py, x1, y1, x2, y2));
      }
      if (dLine <= halfW) white = Math.max(white, pathAlpha);
      for (const [ax, ay, bx, by, br] of pxBars) {
        if (inRoundedRect(px, py, ax, ay, bx - ax, by - ay, br)) white = 1;
      }
      if (white > 0) {
        r = Math.round(r + (255 - r) * white);
        g = Math.round(g + (255 - g) * white);
        b = Math.round(b + (255 - b) * white);
      }
      const i = (y * W + x) * 3;
      img[i] = r;
      img[i + 1] = g;
      img[i + 2] = b;
    }
  }

  // downsample SS x SS -> size x size
  const out = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const si = ((y * SS + dy) * W + (x * SS + dx)) * 3;
          r += img[si];
          g += img[si + 1];
          b += img[si + 2];
        }
      }
      const n = SS * SS;
      const oi = (y * size + x) * 3;
      out[oi] = Math.round(r / n);
      out[oi + 1] = Math.round(g / n);
      out[oi + 2] = Math.round(b / n);
    }
  }
  return out;
}

const jobs = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, false],
];
for (const [name, size, maskable] of jobs) {
  const png = encodePNG(size, size, render(size, { maskable }));
  writeFileSync(join(outDir, name), png);
  console.log("wrote", name, png.length, "bytes");
}
