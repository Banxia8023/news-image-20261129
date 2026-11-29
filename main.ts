// news-image-20261129 — "The World Today": one front page summing up the
// world news of Sunday 29 November 2026, drawn at runtime with an embedded
// 5x7 bitmap font and a hand-rolled PNG encoder. No network, no randomness,
// no timestamps: two runs write identical bytes.
// Run: node main.ts [output-path]   (default /output/entry.png)

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const W = 1024;
const H = 1024;
const PAPER = [246, 241, 229];
const INK = [26, 26, 26];
const RED = [180, 35, 24];
const BLUE = [29, 78, 216];
const GOLD = [190, 145, 30];
const MUTED = [107, 98, 82];
const LIGHT = [233, 226, 208];
const WHITE = [255, 255, 255];

const img = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  img[i * 3] = PAPER[0];
  img[i * 3 + 1] = PAPER[1];
  img[i * 3 + 2] = PAPER[2];
}

function px(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  img[o] = c[0];
  img[o + 1] = c[1];
  img[o + 2] = c[2];
}

function rect(x, y, w, h, c) {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) px(i, j, c);
  }
}

function frame(x, y, w, h, c, t) {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

function circle(cx, cy, r, c) {
  for (let j = -r; j <= r; j++) {
    const half = Math.floor(Math.sqrt(r * r - j * j));
    for (let i = -half; i <= half; i++) px(cx + i, cy + j, c);
  }
}

function ring(cx, cy, r, c, t) {
  for (let j = -r; j <= r; j++) {
    for (let i = -r; i <= r; i++) {
      const d = Math.sqrt(i * i + j * j);
      if (d <= r && d > r - t) px(cx + i, cy + j, c);
    }
  }
}

function line(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function thickLine(x0, y0, x1, y1, c, t) {
  const half = Math.floor(t / 2);
  for (let a = -half; a <= half; a++) {
    for (let b = -half; b <= half; b++) line(x0 + a, y0 + b, x1 + a, y1 + b, c);
  }
}

function tri(x0, y0, x1, y1, x2, y2, c) {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) px(x, y, c);
    }
  }
}

// 5x7 bitmap font. Each glyph is 7 rows; bit 4 is the leftmost pixel.
const FONT = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  a: [0x00, 0x00, 0x0e, 0x01, 0x0f, 0x11, 0x0f],
  b: [0x10, 0x10, 0x1e, 0x11, 0x11, 0x11, 0x1e],
  c: [0x00, 0x00, 0x0e, 0x10, 0x10, 0x10, 0x0e],
  d: [0x01, 0x01, 0x0f, 0x11, 0x11, 0x11, 0x0f],
  e: [0x00, 0x00, 0x0e, 0x11, 0x1f, 0x10, 0x0e],
  f: [0x06, 0x08, 0x08, 0x1e, 0x08, 0x08, 0x08],
  g: [0x00, 0x0f, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  h: [0x10, 0x10, 0x1e, 0x11, 0x11, 0x11, 0x11],
  i: [0x04, 0x00, 0x0c, 0x04, 0x04, 0x04, 0x0e],
  j: [0x02, 0x00, 0x06, 0x02, 0x02, 0x12, 0x0c],
  k: [0x10, 0x10, 0x12, 0x14, 0x18, 0x14, 0x12],
  l: [0x0c, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  m: [0x00, 0x00, 0x1a, 0x15, 0x15, 0x15, 0x15],
  n: [0x00, 0x00, 0x1e, 0x11, 0x11, 0x11, 0x11],
  o: [0x00, 0x00, 0x0e, 0x11, 0x11, 0x11, 0x0e],
  p: [0x00, 0x00, 0x1e, 0x11, 0x11, 0x1e, 0x10],
  q: [0x00, 0x00, 0x0f, 0x11, 0x11, 0x0f, 0x01],
  r: [0x00, 0x00, 0x16, 0x19, 0x10, 0x10, 0x10],
  s: [0x00, 0x00, 0x0f, 0x10, 0x0e, 0x01, 0x1e],
  t: [0x08, 0x08, 0x1e, 0x08, 0x08, 0x09, 0x06],
  u: [0x00, 0x00, 0x11, 0x11, 0x11, 0x13, 0x0d],
  v: [0x00, 0x00, 0x11, 0x11, 0x11, 0x0a, 0x04],
  w: [0x00, 0x00, 0x11, 0x11, 0x15, 0x15, 0x0a],
  x: [0x00, 0x00, 0x11, 0x0a, 0x04, 0x0a, 0x11],
  y: [0x00, 0x00, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  z: [0x00, 0x00, 0x1f, 0x02, 0x04, 0x08, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  "3": [0x0e, 0x11, 0x01, 0x06, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x1f, 0, 0, 0],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "%": [0x18, 0x19, 0x02, 0x04, 0x08, 0x13, 0x18],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "#": [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
  "@": [0x0e, 0x11, 0x17, 0x15, 0x16, 0x10, 0x0e],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  _: [0, 0, 0, 0, 0, 0, 0x1f],
  "*": [0, 0x04, 0x15, 0x0e, 0x15, 0x04, 0],
  "·": [0, 0, 0, 0x0c, 0x0c, 0, 0],
  "•": [0, 0x04, 0x0e, 0x0e, 0x0e, 0x04, 0],
};

function drawChar(ch, x, y, s, c) {
  const g = FONT[ch] || FONT[" "];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if (g[row] & (1 << (4 - col))) rect(x + col * s, y + row * s, s, s, c);
    }
  }
}

function textWidth(str, s) {
  return str.length * 6 * s;
}

function drawText(str, x, y, s, c) {
  for (let i = 0; i < str.length; i++) drawChar(str[i], x + i * 6 * s, y, s, c);
}

function drawCentred(str, cx, y, s, c) {
  drawText(str, cx - Math.floor(textWidth(str, s) / 2), y, s, c);
}

function wrapText(str, maxChars) {
  const words = str.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function drawWrapped(str, x, y, s, c, maxChars, lineH) {
  const lines = wrapText(str, maxChars);
  for (let i = 0; i < lines.length; i++) drawText(lines[i], x, y + i * lineH, s, c);
  return lines.length;
}

// --- pictograms (drawn inside a 64x64 box, or larger for the lead) ---

function iconBallot(x, y, s) {
  // ballot box with a paper slip rising from the slot
  const u = s / 64;
  rect(x + Math.round(22 * u), y + Math.round(2 * u), Math.round(20 * u), Math.round(26 * u), WHITE);
  frame(x + Math.round(22 * u), y + Math.round(2 * u), Math.round(20 * u), Math.round(26 * u), INK, Math.max(1, Math.round(2 * u)));
  thickLine(x + Math.round(27 * u), y + Math.round(20 * u), x + Math.round(31 * u), y + Math.round(25 * u), RED, Math.max(2, Math.round(3 * u)));
  thickLine(x + Math.round(31 * u), y + Math.round(25 * u), x + Math.round(39 * u), y + Math.round(12 * u), RED, Math.max(2, Math.round(3 * u)));
  rect(x + Math.round(6 * u), y + Math.round(28 * u), Math.round(52 * u), Math.round(30 * u), BLUE);
  frame(x + Math.round(6 * u), y + Math.round(28 * u), Math.round(52 * u), Math.round(30 * u), INK, Math.max(1, Math.round(2 * u)));
  rect(x + Math.round(14 * u), y + Math.round(28 * u), Math.round(36 * u), Math.round(3 * u), INK);
}

function iconPin(x, y, s) {
  const u = s / 64;
  circle(x + Math.round(32 * u), y + Math.round(24 * u), Math.round(16 * u), RED);
  circle(x + Math.round(32 * u), y + Math.round(24 * u), Math.round(7 * u), WHITE);
  tri(x + Math.round(32 * u) - Math.round(11 * u), y + Math.round(34 * u), x + Math.round(32 * u) + Math.round(11 * u), y + Math.round(34 * u), x + Math.round(32 * u), y + Math.round(58 * u), RED);
}

function iconBurst(x, y, s) {
  const u = s / 64;
  const cx = x + Math.round(32 * u);
  const cy = y + Math.round(32 * u);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const x1 = cx + Math.round(Math.cos(a) * 12 * u);
    const y1 = cy + Math.round(Math.sin(a) * 12 * u);
    const x2 = cx + Math.round(Math.cos(a) * 28 * u);
    const y2 = cy + Math.round(Math.sin(a) * 28 * u);
    thickLine(x1, y1, x2, y2, RED, Math.max(2, Math.round(3 * u)));
  }
  circle(cx, cy, Math.round(9 * u), INK);
}

function iconUnity(x, y, s) {
  const u = s / 64;
  ring(x + Math.round(24 * u), y + Math.round(32 * u), Math.round(15 * u), BLUE, Math.max(2, Math.round(4 * u)));
  ring(x + Math.round(40 * u), y + Math.round(32 * u), Math.round(15 * u), RED, Math.max(2, Math.round(4 * u)));
}

function iconQuake(x, y, s) {
  const u = s / 64;
  const pts = [
    [6, 34], [16, 34], [22, 18], [30, 46], [38, 22], [46, 40], [58, 34],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    thickLine(x + Math.round(pts[i][0] * u), y + Math.round(pts[i][1] * u), x + Math.round(pts[i + 1][0] * u), y + Math.round(pts[i + 1][1] * u), INK, Math.max(2, Math.round(3 * u)));
  }
  thickLine(x + Math.round(10 * u), y + Math.round(52 * u), x + Math.round(54 * u), y + Math.round(52 * u), RED, Math.max(2, Math.round(3 * u)));
}

function iconRocket(x, y, s) {
  const u = s / 64;
  tri(x + Math.round(32 * u), y + Math.round(4 * u), x + Math.round(22 * u), y + Math.round(26 * u), x + Math.round(42 * u), y + Math.round(26 * u), RED);
  rect(x + Math.round(24 * u), y + Math.round(26 * u), Math.round(16 * u), Math.round(20 * u), INK);
  tri(x + Math.round(32 * u), y + Math.round(60 * u), x + Math.round(26 * u), y + Math.round(46 * u), x + Math.round(38 * u), y + Math.round(46 * u), RED);
}

function iconTrophy(x, y, s) {
  const u = s / 64;
  rect(x + Math.round(18 * u), y + Math.round(8 * u), Math.round(28 * u), Math.round(24 * u), GOLD);
  frame(x + Math.round(18 * u), y + Math.round(8 * u), Math.round(28 * u), Math.round(24 * u), INK, Math.max(1, Math.round(2 * u)));
  thickLine(x + Math.round(18 * u), y + Math.round(12 * u), x + Math.round(8 * u), y + Math.round(20 * u), INK, Math.max(2, Math.round(3 * u)));
  thickLine(x + Math.round(46 * u), y + Math.round(12 * u), x + Math.round(56 * u), y + Math.round(20 * u), INK, Math.max(2, Math.round(3 * u)));
  rect(x + Math.round(29 * u), y + Math.round(32 * u), Math.round(6 * u), Math.round(14 * u), INK);
  rect(x + Math.round(20 * u), y + Math.round(46 * u), Math.round(24 * u), Math.round(6 * u), INK);
  // star on the cup
  circle(x + Math.round(32 * u), y + Math.round(20 * u), Math.round(4 * u), RED);
}

// --- PNG encoding (deterministic: fixed zlib level, no metadata) ---

const CRC_TABLE = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePNG() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    img.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// --- layout: the front page ---

const MX = 36; // margin
const CW = W - MX * 2; // 952

// Masthead
drawCentred("THE WORLD TODAY", W / 2, 30, 7, INK);
rect(MX, 96, CW, 5, RED);
drawCentred("SUNDAY 29 NOVEMBER 2026", W / 2, 112, 3, RED);
drawCentred("The world's news, summed up in one picture", W / 2, 140, 2, MUTED);
rect(MX, 168, CW, 2, INK);

// Lead story: Spain votes
drawText("SPAIN DECIDES", MX, 190, 2, RED);
drawText("SPAIN VOTES AS FAR RIGHT", MX, 216, 5, INK);
drawText("NEARS POWER", MX, 263, 5, INK);
drawWrapped(
  "Spaniards vote in a snap general election today. Polls tip the PP and Vox to a majority, which would put the far right in national government for the first time since Franco. Sanchez fights to keep his job.",
  MX, 322, 2, INK, 57, 20
);
iconBallot(772, 196, 190);
rect(MX, 412, CW, 2, INK);

// Six story cards, 2 columns x 3 rows
const cards = [
  { k: "TAIWAN", h: "Taiwan holds its warm-up vote", d: "Voters cast ballots in a closely watched vote seen as a gauge of the political mood.", icon: iconPin },
  { k: "KUWAIT", h: "Two Italians killed in Kuwait strike", d: "A drone attack hits a facility in Kuwait. Rome blames Iran; Tehran denies any role.", icon: iconBurst },
  { k: "ISRAEL", h: "Netanyahu offers rival the top job", d: "The PM proposes a unity government with Eisenkot as premier first. Talks are held today.", icon: iconUnity },
  { k: "CALIFORNIA", h: "5.0 quake rattles Los Angeles", d: "An offshore tremor shakes the LA area. Smoke is seen at Chevron's El Segundo refinery.", icon: iconQuake },
  { k: "RIYADH", h: "Houthis claim new strikes on Riyadh", d: "Saudi Arabia says it shot down missiles aimed at the airport and energy sites.", icon: iconRocket },
  { k: "SPORT", h: "Alcaraz puts Spain in Davis Cup final", d: "Spain beats Britain 2-0. In chess, Gukesh and Sindarov draw Game 4; the match is 2-2.", icon: iconTrophy },
];
const COLW = 464;
const ROWH = 158;
for (let i = 0; i < cards.length; i++) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const x = MX + col * (COLW + 24);
  const y = 430 + row * (ROWH + 12);
  rect(x, y, 64, 64, LIGHT);
  frame(x, y, 64, 64, INK, 2);
  cards[i].icon(x, y, 64);
  const tx = x + 80;
  drawText(cards[i].k, tx, y + 2, 2, RED);
  drawWrapped(cards[i].h, tx, y + 24, 3, INK, 21, 27);
  drawWrapped(cards[i].d, tx, y + 82, 2, MUTED, 32, 20);
}

// Footer
rect(MX, 940, CW, 2, INK);
drawText("ALSO: Afghan school blast toll rises to 10 dead, 100+ hurt", MX, 954, 2, INK);
drawText("New Zealand election ends in deadlock, outsider is kingmaker", MX, 978, 2, INK);
drawCentred("Stories first reported Sunday 29 November 2026", W / 2, 1002, 2, MUTED);

// --- write out ---
const outPath = process.argv[2] || "/output/entry.png";
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, encodePNG());
