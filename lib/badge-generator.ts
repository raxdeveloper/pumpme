/**
 * Badge generator — dark Solana design system.
 *
 *   #0A0A0A bg, tier-colored stroke, momentum ring, sparkline, change pill.
 *   Used for:
 *     - the on-chain badge NFT image (square 400/800)
 *     - the user's downloadable circular pfp (400x400 with circle clip)
 *
 * Server-side only — node-canvas (`canvas`) requires native bindings.
 */

let createCanvas: any;
try {
  createCanvas = require("canvas").createCanvas;
} catch (e) {
  createCanvas = () => { throw new Error("canvas module is not installed or failed to load native bindings."); };
}
import path from "path";

// Re-export from the client-safe module so consumers don't have to change imports.
export type { Tier } from "@/lib/tier-colors";
export { TIER_COLORS } from "@/lib/tier-colors";
import type { Tier } from "@/lib/tier-colors";
import { TIER_COLORS } from "@/lib/tier-colors";

export interface BadgeData {
  symbol: string;          // e.g. "ALICE"
  displayName: string;
  tier: Tier;
  momentumScore: number;   // 0-100
  priceSol: number;
  change24h: number;       // fraction (0.123 = +12.3%)
  sparkline: number[];     // recent prices, normalized inside
  initials?: string;       // 1-2 chars; falls back to symbol[0]
}

/**
 * Generate the badge as raw SVG (string).
 * 160x200 viewBox. Embed in <img> via data URI for live preview.
 */
export function generateBadgeSVG(d: BadgeData): string {
  const tierColor = TIER_COLORS[d.tier];
  const initials = (d.initials || d.symbol.slice(0, 2)).toUpperCase();
  const ringPct = Math.max(0, Math.min(100, d.momentumScore));
  const ringDashLen = (ringPct / 100) * 213;
  const changePct = (d.change24h * 100).toFixed(1);
  const changeColor = d.change24h >= 0 ? "#14F195" : "#FF4444";
  const changeBg = d.change24h >= 0 ? "rgba(20,241,149,0.15)" : "rgba(255,68,68,0.15)";

  // Normalized sparkline path
  const sparkPath = sparklineToPath(d.sparkline, 20, 175, 120, 20);
  const sparkAreaPath = sparklineToAreaPath(d.sparkline, 20, 175, 120, 20);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="160" height="200">
  <rect x="0" y="0" width="160" height="200" rx="16" fill="#0A0A0A"/>
  <rect x="0" y="0" width="160" height="5" fill="${tierColor}"/>

  <!-- avatar circle -->
  <circle cx="80" cy="62" r="34" fill="#111111" stroke="${tierColor}" stroke-width="1.5"/>
  <text x="80" y="68" font-family="Space Grotesk, sans-serif" font-size="18"
    font-weight="500" fill="${tierColor}" text-anchor="middle" dominant-baseline="middle">${escapeXml(initials)}</text>

  <!-- momentum ring -->
  <circle cx="80" cy="62" r="34" fill="none" stroke="${tierColor}" stroke-width="2.5"
    stroke-linecap="round"
    stroke-dasharray="${ringDashLen.toFixed(2)} ${(213 - ringDashLen).toFixed(2)}"
    stroke-dashoffset="-53"
    transform="rotate(-90 80 62)"/>

  <!-- token symbol -->
  <text x="80" y="114" font-family="Space Grotesk, sans-serif" font-size="15"
    font-weight="600" fill="#FFFFFF" text-anchor="middle">$${escapeXml(d.symbol)}</text>

  <!-- display name -->
  <text x="80" y="130" font-family="Inter, sans-serif" font-size="10"
    fill="rgba(255,255,255,0.45)" text-anchor="middle"
    letter-spacing="0.5">${escapeXml(truncate(d.displayName, 22))}</text>

  <!-- sparkline area + line -->
  <path d="${sparkAreaPath}" fill="${tierColor}" fill-opacity="0.08"/>
  <path d="${sparkPath}" fill="none" stroke="${tierColor}" stroke-width="1.5"/>

  <!-- price + change -->
  <text x="20" y="192" font-family="Inter, sans-serif" font-size="11"
    font-weight="500" fill="#FFFFFF">${formatSol(d.priceSol)}</text>

  <rect x="100" y="183" width="48" height="14" rx="7" fill="${changeBg}"/>
  <text x="124" y="193" font-family="Inter, sans-serif" font-size="10"
    font-weight="500" fill="${changeColor}" text-anchor="middle">${d.change24h >= 0 ? "+" : ""}${changePct}%</text>

  <!-- score badge -->
  <text x="140" y="22" font-family="Inter, sans-serif" font-size="9"
    font-weight="700" fill="${tierColor}" text-anchor="end">${ringPct}</text>

  <!-- watermark -->
  <text x="80" y="200" font-family="Inter, sans-serif" font-size="7"
    fill="rgba(255,255,255,0.15)" text-anchor="middle">pumpme.tech</text>
</svg>`;
}

/**
 * Render the badge to a PNG buffer at the given size.
 */
export async function generateBadgePNG(
  d: BadgeData,
  size: 400 | 800 = 400
): Promise<Buffer> {
  // Aspect ratio matches the SVG (160:200 = 4:5). Scale width to maintain proportions.
  const w = (size * 160) / 200;
  const h = size;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  drawBadge(ctx, d, w, h);
  return canvas.toBuffer("image/png");
}

/**
 * Generate a 400x400 circular profile picture (downloadable identity card).
 */
export async function generateDPPNG(d: BadgeData): Promise<Buffer> {
  const canvas = createCanvas(400, 400);
  const ctx = canvas.getContext("2d");

  // Clip to circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(200, 200, 200, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  // Solid bg
  ctx.fillStyle = "#0A0A0A";
  ctx.fillRect(0, 0, 400, 400);

  // Top tier band (8px arc-thick stripe near top)
  const tierColor = TIER_COLORS[d.tier];
  ctx.fillStyle = tierColor;
  ctx.fillRect(0, 0, 400, 12);

  // Avatar circle in center
  const cx = 200;
  const cy = 170;
  const r = 80;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#111111";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = tierColor;
  ctx.stroke();

  // Initials
  const initials = (d.initials || d.symbol.slice(0, 2)).toUpperCase();
  ctx.fillStyle = tierColor;
  ctx.font = "600 44px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials, cx, cy + 4);

  // Momentum ring
  const ringPct = Math.max(0, Math.min(100, d.momentumScore));
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * ringPct) / 100);
  ctx.strokeStyle = tierColor;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.stroke();

  // Symbol
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "600 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`$${d.symbol.toUpperCase()}`, cx, cy + r + 40);

  // Display name
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "400 14px sans-serif";
  ctx.fillText(truncate(d.displayName, 30), cx, cy + r + 64);

  // Tier label
  ctx.fillStyle = tierColor;
  ctx.font = "500 12px sans-serif";
  ctx.fillText(d.tier.toUpperCase(), cx, cy + r + 86);

  // Watermark
  ctx.fillStyle = "rgba(255,255,255,0.30)";
  ctx.font = "500 11px sans-serif";
  ctx.fillText("pumpme.tech", cx, 380);

  ctx.restore();
  return canvas.toBuffer("image/png");
}

// -------- Internal helpers --------

function drawBadge(
  ctx: CanvasRenderingContext2D,
  d: BadgeData,
  w: number,
  h: number
) {
  const sx = w / 160; // scale x
  const sy = h / 200;
  const tierColor = TIER_COLORS[d.tier];

  // Background w/ rounded corners
  ctx.fillStyle = "#0A0A0A";
  roundRect(ctx, 0, 0, w, h, 16 * sx);
  ctx.fill();

  // Top stripe
  ctx.fillStyle = tierColor;
  ctx.fillRect(0, 0, w, 5 * sy);

  // Avatar
  const cx = 80 * sx;
  const cy = 62 * sy;
  const r = 34 * sx;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#111111";
  ctx.fill();
  ctx.lineWidth = 1.5 * sx;
  ctx.strokeStyle = tierColor;
  ctx.stroke();

  // Initials
  const initials = (d.initials || d.symbol.slice(0, 2)).toUpperCase();
  ctx.fillStyle = tierColor;
  ctx.font = `500 ${18 * sx}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials, cx, cy + 1 * sy);

  // Momentum ring
  const ringPct = Math.max(0, Math.min(100, d.momentumScore));
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * ringPct) / 100);
  ctx.strokeStyle = tierColor;
  ctx.lineWidth = 2.5 * sx;
  ctx.lineCap = "round";
  ctx.stroke();

  // Symbol
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `600 ${15 * sx}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`$${d.symbol.toUpperCase()}`, 80 * sx, 114 * sy);

  // Display name
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = `400 ${10 * sx}px sans-serif`;
  ctx.fillText(truncate(d.displayName, 22), 80 * sx, 130 * sy);

  // Sparkline
  drawSparkline(ctx, d.sparkline, 20 * sx, 175 * sy, 120 * sx, 20 * sy, tierColor);

  // Price
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `500 ${11 * sx}px sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(formatSol(d.priceSol), 20 * sx, 192 * sy);

  // Change pill
  const changeColor = d.change24h >= 0 ? "#14F195" : "#FF4444";
  const changeBg = d.change24h >= 0 ? "rgba(20,241,149,0.15)" : "rgba(255,68,68,0.15)";
  const pillX = 100 * sx;
  const pillY = 183 * sy;
  const pillW = 48 * sx;
  const pillH = 14 * sy;
  ctx.fillStyle = changeBg;
  roundRect(ctx, pillX, pillY, pillW, pillH, 7 * sy);
  ctx.fill();
  ctx.fillStyle = changeColor;
  ctx.font = `500 ${10 * sx}px sans-serif`;
  ctx.textAlign = "center";
  const sign = d.change24h >= 0 ? "+" : "";
  ctx.fillText(`${sign}${(d.change24h * 100).toFixed(1)}%`, pillX + pillW / 2, pillY + pillH / 2 + 3 * sx);

  // Score
  ctx.fillStyle = tierColor;
  ctx.font = `700 ${9 * sx}px sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(`${ringPct}`, 140 * sx, 22 * sy);

  // Watermark
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.font = `400 ${7 * sx}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("pumpme.tech", 80 * sx, 197 * sy);
}

function drawSparkline(
  ctx: CanvasRenderingContext2D,
  vals: number[],
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  if (vals.length < 2) return;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;

  const points = vals.map((v, i) => {
    const px = x + (i / (vals.length - 1)) * w;
    const py = y - ((v - min) / range) * h;
    return [px, py] as const;
  });

  // Area fill
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.08;
  ctx.beginPath();
  ctx.moveTo(points[0][0], y);
  points.forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.lineTo(points[points.length - 1][0], y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Line
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  points.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
}

function sparklineToPath(
  vals: number[],
  x: number,
  y: number,
  w: number,
  h: number
): string {
  if (vals.length < 2) return "";
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  return vals
    .map((v, i) => {
      const px = x + (i / (vals.length - 1)) * w;
      const py = y - ((v - min) / range) * h;
      return `${i === 0 ? "M" : "L"}${px.toFixed(2)},${py.toFixed(2)}`;
    })
    .join(" ");
}

function sparklineToAreaPath(
  vals: number[],
  x: number,
  y: number,
  w: number,
  h: number
): string {
  if (vals.length < 2) return "";
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const top = vals
    .map((v, i) => {
      const px = x + (i / (vals.length - 1)) * w;
      const py = y - ((v - min) / range) * h;
      return `${i === 0 ? "M" : "L"}${px.toFixed(2)},${py.toFixed(2)}`;
    })
    .join(" ");
  const xLast = x + w;
  return `${top} L${xLast.toFixed(2)},${y.toFixed(2)} L${x.toFixed(2)},${y.toFixed(2)} Z`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatSol(sol: number): string {
  if (sol === 0) return "0 SOL";
  if (sol < 0.0001) return `${sol.toExponential(2)} SOL`;
  if (sol < 1) return `${sol.toFixed(4)} SOL`;
  return `${sol.toFixed(3)} SOL`;
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function tierFromScore(score: number): Tier {
  if (score >= 100) return "Graduate";
  if (score >= 81) return "Platinum";
  if (score >= 61) return "Gold";
  if (score >= 31) return "Silver";
  return "Bronze";
}
