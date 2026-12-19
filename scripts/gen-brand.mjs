// Generates brand PNGs + favicon.ico + OG image from the SVG sources.
// Dev-only: sharp is a devDependency, not shipped to the client bundle.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brandDir = join(root, "public", "brand");
const favDir = join(root, "public", "favicon");
mkdirSync(favDir, { recursive: true });

const iconSvg = readFileSync(join(brandDir, "logo-icon.svg"));

async function png(svg, size, out, { density = 300 } = {}) {
  await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toFile(out);
  console.log("wrote", out);
}

// ---- Brand PNGs (icon only) ----
await png(iconSvg, 192, join(brandDir, "logo-192.png"));
await png(iconSvg, 512, join(brandDir, "logo-512.png"));

// ---- Favicons ----
await png(iconSvg, 16, join(favDir, "favicon-16x16.png"));
await png(iconSvg, 32, join(favDir, "favicon-32x32.png"));
await png(iconSvg, 48, join(favDir, "favicon-48x48.png"));
await png(iconSvg, 180, join(favDir, "apple-touch-icon.png"));
await png(iconSvg, 192, join(favDir, "android-chrome-192x192.png"));
await png(iconSvg, 512, join(favDir, "android-chrome-512x512.png"));

// ---- favicon.ico (PNG-compressed frames: 16/32/48) ----
const frames = [];
for (const size of [16, 32, 48]) {
  const buf = await sharp(Buffer.from(iconSvg))
    .resize(size, size)
    .png()
    .toBuffer();
  frames.push({ size, buf });
}
{
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(frames.length, 4);
  let offset = 6 + frames.length * 16;
  const entries = [];
  const dataParts = [];
  for (const { size, buf } of frames) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0); // width
    e.writeUInt8(size >= 256 ? 0 : size, 1); // height
    e.writeUInt8(0, 2); // palette
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bpp
    e.writeUInt32LE(buf.length, 8); // bytes
    e.writeUInt32LE(offset, 12); // image offset
    entries.push(e);
    dataParts.push(buf);
    offset += buf.length;
  }
  writeFileSync(join(favDir, "favicon.ico"), Buffer.concat([header, ...entries, ...dataParts]));
  console.log("wrote favicon.ico");
}

// ---- OG image 1200x630 ----
const ogSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0F172A"/>
      <stop offset="1" stop-color="#1E293B"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2563EB"/>
      <stop offset="1" stop-color="#3B82F6"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1050" cy="120" r="260" fill="#2563EB" opacity="0.12"/>
  <circle cx="120" cy="560" r="200" fill="#3B82F6" opacity="0.08"/>
  <g transform="translate(96,225) scale(2.8)">
    <rect width="64" height="64" rx="14" fill="url(#accent)"/>
    <polyline points="13,42 30,27 51,15" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
    <rect x="15" y="36" width="9" height="14" rx="2.5" fill="#ffffff"/>
    <rect x="27.5" y="28" width="9" height="22" rx="2.5" fill="#ffffff"/>
    <rect x="40" y="20" width="9" height="30" rx="2.5" fill="#ffffff"/>
  </g>
  <text x="330" y="305" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="92" font-weight="700" letter-spacing="-2">
    <tspan fill="#ffffff">Agency</tspan><tspan fill="#3B82F6"> Reports</tspan>
  </text>
  <text x="334" y="385" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="38" font-weight="500" fill="#94A3B8">
    Automated client reporting for agencies
  </text>
  <text x="334" y="450" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="26" font-weight="500" fill="#64748B">
    Meta Ads · GA4 · Facebook · Instagram
  </text>
  <rect x="96" y="520" width="120" height="6" rx="3" fill="url(#accent)"/>
</svg>`;
await sharp(Buffer.from(ogSvg)).png().toFile(join(root, "public", "og-image.png"));
console.log("wrote og-image.png");
