// Isometrische pixel-art primitieven. Alles wordt op lage resolutie getekend
// en daarna met 'nearest neighbour' opgeschaald voor die echte retro-look.
export const TW = 32, TH = 16, WALL_H = 76;

export const P = (x, y, z = 0) => [(x - y) * 16, (x + y) * 8 - z];

// ------------------------------------------------------------ kleur
const cache = new Map();
export function rgb(hex) {
  let c = cache.get(hex);
  if (c) return c;
  if (hex.startsWith('rgba')) { const m = hex.match(/[\d.]+/g).map(Number); c = m; }
  else { const h = hex.replace('#', ''); c = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]; }
  cache.set(hex, c);
  return c;
}
export function shade(hex, f) {
  const [r, g, b, a = 1] = rgb(hex);
  const k = (v) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  return a < 1 ? `rgba(${k(r)},${k(g)},${k(b)},${a})` : `#${[k(r), k(g), k(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `#${[0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0')).join('')}`;
}

// ------------------------------------------------------------ scanline polygon
export function poly(ctx, pts, color) {
  if (color) ctx.fillStyle = color;
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  minY = Math.floor(minY); maxY = Math.ceil(maxY);
  const n = pts.length;
  for (let y = minY; y < maxY; y++) {
    const yc = y + 0.5;
    let xl = Infinity, xr = -Infinity;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
      if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) {
        const x = x0 + ((yc - y0) / (y1 - y0)) * (x1 - x0);
        if (x < xl) xl = x; if (x > xr) xr = x;
      }
    }
    if (xl < xr) { const a = Math.round(xl), b = Math.round(xr); if (b > a) ctx.fillRect(a, y, b - a, 1); }
  }
}

export function line(ctx, x0, y0, x1, y1, color) {
  if (color) ctx.fillStyle = color;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// ------------------------------------------------------------ iso box
// Spiegel-vlag: bij gespiegelde sprites wisselen linker/rechter schaduw
let MIRROR = false;
export const setMirror = (m) => { MIRROR = m; };
export const isMirror = () => MIRROR;

export function box(ctx, x, y, z, w, d, h, color, o = {}) {
  const top = o.top || shade(color, 1.18);
  let L = o.left || color, R = o.right || shade(color, 0.72);
  if (MIRROR && !o.noSwap) [L, R] = [R, L];
  const a = P(x, y, z + h), b = P(x + w, y, z + h), c = P(x + w, y + d, z + h), e = P(x, y + d, z + h);
  const c0 = P(x + w, y + d, z), e0 = P(x, y + d, z), b0 = P(x + w, y, z);
  if (o.outline !== false) {
    const ol = o.outline || shade(color, 0.38);
    const sil = [a, b, b0, c0, e0, e];
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poly(ctx, sil.map(([px, py]) => [px + ox, py + oy]), ol);
  }
  if (h > 0) {
    poly(ctx, [e, c, c0, e0], L);
    poly(ctx, [c, b, b0, c0], R);
  }
  if (!o.noTop) poly(ctx, [a, b, c, e], top);
}

// vlak op de bovenkant (horizontaal) op hoogte z
export function topQuad(ctx, x, y, z, w, d, color) {
  poly(ctx, [P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], color);
}
// verticaal vlak met normaal +y (zichtbaar linksvoor) op y, van x..x+w, z..z+h
export function faceY(ctx, x, y, z, w, h, color) {
  poly(ctx, [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y, z), P(x, y, z)], color);
}
// verticaal vlak met normaal +x (zichtbaar rechtsvoor) op x, van y..y+d
export function faceX(ctx, x, y, z, d, h, color) {
  poly(ctx, [P(x, y, z + h), P(x, y + d, z + h), P(x, y + d, z), P(x, y, z)], color);
}
// pixel op een punt in 3D
export function dot(ctx, x, y, z, color, s = 1) {
  const [px, py] = P(x, y, z);
  ctx.fillStyle = color; ctx.fillRect(Math.round(px), Math.round(py), s, s);
}

// deterministische "random"
export function hash(a, b = 0, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// ------------------------------------------------------------ sprites
// Teken in een tijdelijk canvas, snijd bij en bewaar het ankerpunt.
const scratch = document.createElement('canvas');
scratch.width = 360; scratch.height = 360;
const sctx = scratch.getContext('2d', { willReadFrequently: true });

export function makeSprite(drawFn, mirror = false, outlineColor = null) {
  const OX = 180, OY = 260;
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, 360, 360);
  sctx.save();
  sctx.translate(OX, OY);
  if (mirror) sctx.scale(-1, 1);
  setMirror(mirror);
  drawFn(sctx);
  setMirror(false);
  sctx.restore();
  const img = sctx.getImageData(0, 0, 360, 360);
  const d = img.data;
  if (outlineColor) {
    const [r, g, b] = rgb(outlineColor);
    const src = new Uint8Array(360 * 360);
    for (let i = 0; i < 360 * 360; i++) src[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    for (let y = 1; y < 359; y++) for (let x = 1; x < 359; x++) {
      const i = y * 360 + x;
      if (src[i]) continue;
      if (src[i - 1] || src[i + 1] || src[i - 360] || src[i + 360]) { d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
    }
  }
  let x0 = 360, y0 = 360, x1 = -1, y1 = -1;
  for (let y = 0; y < 360; y++) for (let x = 0; x < 360; x++) {
    if (d[(y * 360 + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const cx = c.getContext('2d');
  const crop = new ImageData(w, h);
  for (let y = 0; y < h; y++) {
    const srcStart = ((y + y0) * 360 + x0) * 4;
    crop.data.set(d.subarray(srcStart, srcStart + w * 4), y * w * 4);
  }
  cx.putImageData(crop, 0, 0);
  return { canvas: c, ax: OX - x0, ay: OY - y0, w, h, alpha: crop.data };
}

export function spriteHit(s, lx, ly) {
  // lx, ly relatief aan de linkerbovenhoek van de sprite
  // Muurobjecten (t: 4.6) en lopende avatars staan op een gebroken positie: rond af op
  // een hele pixel, anders is alpha[...] undefined en mist elke klik.
  lx = Math.round(lx); ly = Math.round(ly);
  if (lx < 0 || ly < 0 || lx >= s.w || ly >= s.h) return false;
  return s.alpha[(ly * s.w + lx) * 4 + 3] > 40;
}

// Klein 3x5 pixel-lettertype voor op borden en schermen
const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', '&': '010101010101011', '-': '000000111000000', '.': '000000000000010', '!': '010010010000010',
  '?': '110001010000010', ':': '000010000010000', ' ': '000000000000000', '/': '001001010100100', "'": '010010000000000', ',': '000000000010100', '(': '010100100100010', ')': '010001001001010',
};
export function pixelText(ctx, text, x, y, color, scale = 1) {
  ctx.fillStyle = color;
  let cx = Math.round(x);
  for (const ch of String(text).toUpperCase()) {
    const g = FONT[ch] || FONT['?'];
    for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(cx + (i % 3) * scale, Math.round(y) + Math.floor(i / 3) * scale, scale, scale);
    cx += 4 * scale;
  }
}
export const pixelTextWidth = (text, scale = 1) => String(text).length * 4 * scale - scale;

// Tekst die meeloopt met de schuinte van een muur. (cx, cy) = midden in lokale
// sprite-coördinaten; houdt rekening met spiegeling zodat tekst leesbaar blijft.
export function wallText(ctx, text, cx, cy, color, scale = 1) {
  const W = pixelTextWidth(text, scale);
  const X0 = MIRROR ? -cx : cx;
  const slope = MIRROR ? -0.5 : 0.5;
  const sx = Math.round(X0 - W / 2), sy = Math.round(cy - (W / 2) * slope - 2.5 * scale);
  ctx.fillStyle = color;
  let gx = 0;
  for (const ch of String(text).toUpperCase()) {
    const g = FONT[ch] || FONT['?'];
    const gy = Math.round((gx + 1.5 * scale) * slope);
    for (let i = 0; i < 15; i++) {
      if (g[i] !== '1') continue;
      const X = sx + gx + (i % 3) * scale, Y = sy + gy + Math.floor(i / 3) * scale;
      ctx.fillRect(MIRROR ? -X - scale : X, Y, scale, scale);
    }
    gx += 4 * scale;
  }
}
