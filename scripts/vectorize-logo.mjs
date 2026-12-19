// Vectorizes the "Agency Reports" wordmark into pure SVG <path> data
// using Inter Bold — zero font dependency at render time.
// Re-run after changing logo.svg / logo-white.svg text or font.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import opentype from "opentype.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const font = opentype.parse(
  readFileSync(join(root, "public", "fonts", "Inter-Bold.ttf")).buffer
);

const FONT_SIZE = 30;
const X = 92;
const BASELINE_Y = 54;

function wordPath(word, x) {
  const p = font.getPath(word, x, BASELINE_Y, FONT_SIZE);
  // getPath() already returns y-down SVG coordinates — flipY must be off
  // or toPathData flips the glyphs vertically (upside-down text).
  return typeof p.toPathData === "function"
    ? p.toPathData({ flipY: false })
    : p.commands
        .map((c) => {
          const pts = c.points.map(([px, py]) => `${px.toFixed(2)} ${py.toFixed(2)}`).join(" ");
          return `${c.type} ${pts}`;
        })
        .join(" ");
}

const agencyX = X;
const reportsX = X + font.getAdvanceWidth("Agency ", FONT_SIZE);
const agencyD = wordPath("Agency", agencyX);
const reportsD = wordPath("Reports", reportsX);

const ICON = `  <g transform="translate(12,8)">
    <rect width="64" height="64" rx="14" fill="{ICON_BG}"/>
    <polyline points="13,42 30,27 51,15" fill="none" stroke="{GLYPH}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
    <rect x="15" y="36" width="9" height="14" rx="2.5" fill="{GLYPH}"/>
    <rect x="27.5" y="28" width="9" height="22" rx="2.5" fill="{GLYPH}"/>
    <rect x="40" y="20" width="9" height="30" rx="2.5" fill="{GLYPH}"/>
  </g>`;

function build({ iconBg, glyph, agencyFill, reportsFill }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 336 80">
${ICON.replaceAll("{ICON_BG}", iconBg).replaceAll("{GLYPH}", glyph)}
  <path d="${agencyD}" fill="${agencyFill}"/>
  <path d="${reportsD}" fill="${reportsFill}"/>
</svg>
`;
}

writeFileSync(
  join(root, "public", "brand", "logo.svg"),
  build({ iconBg: "#2563EB", glyph: "#ffffff", agencyFill: "#0F172A", reportsFill: "#2563EB" })
);
writeFileSync(
  join(root, "public", "brand", "logo-white.svg"),
  build({ iconBg: "#ffffff", glyph: "#2563EB", agencyFill: "#ffffff", reportsFill: "#ffffff" })
);
console.log("vectorized logo.svg + logo-white.svg");
