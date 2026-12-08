// Alle meubels ("furni") – procedureel getekende pixel-art.
import { box, topQuad, faceY, faceX, P, poly, line, shade, hash, makeSprite, pixelText, pixelTextWidth, wallText } from './iso.js';
import { meta } from '/shared/catalog.js';

const WOOD = '#a86e3c', WOOD_D = '#7a4a26', WOOD_L = '#c98d55', METAL = '#a4adb8', DARK = '#2e2f38', WHITE = '#f2f0ea', BEIGE = '#ddd6c2';
const GLASS = 'rgba(160,220,255,0.55)';

function G(c) {
  return {
    c,
    B: (x, y, z, w, d, h, col, o) => box(c, x, y, z, w, d, h, col, o),
    T: (x, y, z, w, d, col) => topQuad(c, x, y, z, w, d, col),
    FY: (x, y, z, w, h, col) => faceY(c, x, y, z, w, h, col),
    FX: (x, y, z, d, h, col) => faceX(c, x, y, z, d, h, col),
    px(x, y, z, col, s = 1) { const [a, b] = P(x, y, z); c.fillStyle = col; c.fillRect(Math.round(a), Math.round(b), s, s); },
    poly: (pts, col) => poly(c, pts, col),
    line: (x0, y0, x1, y1, col) => line(c, x0, y0, x1, y1, col),
    wtext(u, y, z, text, col, scale = 1) { const [a, b] = P(u, y, z); wallText(c, text, a, b, col, scale); },
  };
}

// handige bouwstenen
function legs4(g, x, y, w, d, h, col) {
  const s = 0.1;
  g.B(x, y, 0, s, s, h, col); g.B(x + w - s, y, 0, s, s, h, col);
  g.B(x, y + d - s, 0, s, s, h, col); g.B(x + w - s, y + d - s, 0, s, s, h, col);
}
function crt(g, x, y, z, frame, scr = '#2a6fd8') {
  g.B(x, y, z, 0.62, 0.42, 13, BEIGE);
  g.B(x + 0.08, y + 0.12, z - 2, 0.46, 0.25, 2, shade(BEIGE, 0.8));
  const sy = y + 0.42;
  g.FY(x + 0.07, sy, z + 2, 0.48, 9, '#1a1a22');
  g.FY(x + 0.1, sy, z + 3, 0.42, 7, scr);
  // tekstregels op het scherm
  for (let i = 0; i < 3; i++) {
    const len = 0.15 + hash(frame, i) * 0.22;
    g.FY(x + 0.14, sy, z + 8 - i * 2, len, 1, 'rgba(255,255,255,0.85)');
  }
  if (frame % 2) g.FY(x + 0.14 + 0.25, sy, z + 4, 0.04, 1, '#ffffff');
}
function flatMonitor(g, x, y, z, frame, scr = '#3aa0ff') {
  g.B(x + 0.25, y + 0.1, z, 0.12, 0.1, 5, DARK);
  g.B(x, y + 0.12, z + 5, 0.62, 0.06, 12, DARK);
  g.FY(x + 0.04, y + 0.18, z + 6, 0.54, 10, scr);
  for (let i = 0; i < 3; i++) g.FY(x + 0.08, y + 0.18, z + 13 - i * 3, 0.1 + hash(frame, i, 7) * 0.32, 1, 'rgba(255,255,255,0.8)');
}
function plantLeaves(g, cx, cy, z, col, n = 7, spread = 0.32, seed = 1) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed;
    const r = spread * (0.5 + hash(i, seed) * 0.5);
    const lx = cx + Math.cos(a) * r - 0.09, ly = cy + Math.sin(a) * r - 0.09;
    const lz = z + 2 + hash(i, seed, 3) * 12;
    g.B(lx, ly, lz, 0.18, 0.18, 4, i % 2 ? col : shade(col, 1.15), { outline: shade(col, 0.45) });
  }
  g.B(cx - 0.1, cy - 0.1, z + 10, 0.2, 0.2, 8, shade(col, 1.1), { outline: shade(col, 0.45) });
}

// Rond wiel in het vlak y (zichtbaar linksvoor), middelpunt cx, straal r pixels
function wheel(g, cx, y, r, rim = '#9aa3ad') {
  const ring = (rr, col) => g.poly(Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return P(cx + (Math.cos(a) * rr) / 17.9, y, r + Math.sin(a) * rr);
  }), col);
  ring(r + 1, '#0e0e10'); ring(r, '#1a1a1e'); ring(r * 0.5, rim); ring(r * 0.2, shade(rim, 0.6));
}

// ===================================================================== VLOER
export const DRAW = {
  desk(g) {
    g.B(0.05, 0.1, 0, 0.12, 0.8, 15, WOOD_D);
    g.B(1.83, 0.1, 0, 0.12, 0.8, 15, WOOD_D);
    g.B(0.17, 0.12, 4, 1.66, 0.06, 11, shade(WOOD_D, 0.9));
    g.B(0, 0.05, 15, 2, 0.9, 3, WOOD);
    g.B(1.2, 0.25, 18, 0.35, 0.25, 1, WHITE); // papiertje
    g.B(0.25, 0.3, 18, 0.12, 0.12, 5, '#e8384f'); // mok
  },
  pcdesk(g, o) {
    DRAW.desk(g);
    crt(g, 0.65, 0.15, 18, o.frame);
    g.B(0.6, 0.66, 18, 0.7, 0.18, 1, BEIGE);
    g.B(1.45, 0.66, 18, 0.14, 0.16, 1, BEIGE);
  },
  callcenter(g, o) {
    g.B(0, 0.02, 0, 2, 0.1, 30, '#5fb7d8', { top: '#9ad8ef' });
    g.B(0.05, 0.15, 0, 0.12, 0.75, 15, '#d8dde2');
    g.B(1.83, 0.15, 0, 0.12, 0.75, 15, '#d8dde2');
    g.B(0, 0.12, 15, 2, 0.83, 3, '#eef0f2');
    flatMonitor(g, 0.55, 0.15, 18, o.frame);
    g.B(1.35, 0.35, 18, 0.3, 0.25, 3, DARK); // telefoon
    g.B(1.38, 0.4, 21, 0.24, 0.1, 2, '#e8384f');
    g.px(1.5, 0.6, 21.5, o.frame % 2 ? '#6aff6a' : '#2a8a2a', 2);
    // headset
    g.B(0.25, 0.55, 18, 0.06, 0.06, 6, DARK); g.B(0.25, 0.55, 24, 0.22, 0.06, 1, DARK); g.B(0.42, 0.55, 18, 0.08, 0.08, 6, DARK);
  },
  chair(g, o) {
    const col = o.v === 'red' ? '#c8343a' : '#3a4a78';
    g.B(0.42, 0.42, 0, 0.16, 0.16, 7, DARK);
    g.B(0.25, 0.48, 0, 0.5, 0.04, 1, DARK); g.B(0.48, 0.25, 0, 0.04, 0.5, 1, DARK);
    g.B(0.2, 0.2, 7, 0.6, 0.6, 3, col);
    if (!o.back) g.B(0.14, 0.22, 10, 0.12, 0.56, 13, col);
  },
  chair_front(g, o) {
    const col = o.v === 'red' ? '#c8343a' : '#3a4a78';
    g.B(0.22, 0.74, 10, 0.56, 0.12, 13, col);
  },
  armchair(g) {
    const c = '#7a3a8a';
    g.B(0.1, 0.1, 0, 0.8, 0.8, 9, c);
    g.B(0.1, 0.1, 9, 0.22, 0.8, 13, c);
    g.B(0.32, 0.1, 9, 0.58, 0.16, 6, c);
    g.B(0.32, 0.74, 9, 0.58, 0.16, 6, c);
    g.B(0.34, 0.27, 9, 0.52, 0.46, 2, shade(c, 1.2));
  },
  sofa(g) {
    const c = '#2f8a6a';
    g.B(0.04, 0.1, 0, 1.92, 0.82, 9, c);
    g.B(0.04, 0.1, 9, 1.92, 0.24, 14, c);
    g.B(0.04, 0.34, 9, 0.22, 0.58, 7, c);
    g.B(1.74, 0.34, 9, 0.22, 0.58, 7, c);
    g.B(0.28, 0.36, 9, 0.7, 0.52, 2, shade(c, 1.2));
    g.B(1.02, 0.36, 9, 0.7, 0.52, 2, shade(c, 1.2));
  },
  bench(g) {
    g.B(0.1, 0.3, 0, 0.1, 0.4, 8, DARK); g.B(1.8, 0.3, 0, 0.1, 0.4, 8, DARK);
    g.B(0.02, 0.22, 8, 1.96, 0.56, 3, WOOD);
    for (let i = 1; i < 4; i++) g.T(0.02, 0.22 + i * 0.14, 11, 1.96, 0.01, WOOD_D);
  },
  beanbag(g, o) {
    // kleur vast te zetten met v: 'red' | 'yellow' | 'blue' | 'purple', anders afhankelijk van de plek
    const COLS = { red: '#e8384f', yellow: '#ffd23a', blue: '#2fb4ff', purple: '#9a4bd8' };
    const c = COLS[o.v] || Object.values(COLS)[Math.floor(hash(o.f?.x || 1, o.f?.y || 2) * 4)];
    g.B(0.12, 0.12, 0, 0.76, 0.76, 7, c);
    g.B(0.12, 0.12, 7, 0.3, 0.76, 9, c);
    g.B(0.42, 0.18, 7, 0.4, 0.64, 2, shade(c, 1.2));
  },
  stool(g) { g.B(0.4, 0.4, 0, 0.2, 0.2, 9, METAL); g.B(0.22, 0.22, 9, 0.56, 0.56, 3, '#c8343a'); },
  plant(g, o) {
    g.B(0.28, 0.28, 0, 0.44, 0.44, 10, '#c0643a', { top: '#5a3a22' });
    plantLeaves(g, 0.5, 0.5, 10, '#3fa04a', 8, 0.32, (o.f?.x || 0) + (o.f?.y || 0));
  },
  palm(g) {
    g.B(0.3, 0.3, 0, 0.4, 0.4, 9, '#d9c7a0', { top: '#5a3a22' });
    g.B(0.45, 0.45, 9, 0.1, 0.1, 24, '#8a5a2a');
    const fr = [[-0.45, 0], [0.45, 0], [0, -0.45], [0, 0.45], [-0.3, -0.3], [0.3, 0.3], [0.3, -0.3], [-0.3, 0.3]];
    fr.forEach(([dx, dy], i) => {
      for (let k = 1; k <= 3; k++) g.B(0.45 + dx * k / 3, 0.45 + dy * k / 3, 33 - k * 2.5, 0.14, 0.14, 3, i % 2 ? '#2f9a3a' : '#48b852', { outline: '#1d5a22' });
    });
  },
  bookshelf(g, o) {
    g.B(0.02, 0.05, 0, 1.96, 0.45, 46, WOOD_D);
    const fy = 0.5;
    g.FY(0.08, fy, 2, 1.84, 42, shade(WOOD_D, 0.55));
    for (let s = 0; s < 3; s++) {
      const z0 = 3 + s * 14;
      let x = 0.1;
      let i = 0;
      while (x < 1.85) {
        const bw = 0.07 + hash(s, i, 3) * 0.08;
        const bh = 8 + Math.floor(hash(i, s, 9) * 4);
        const col = ['#c8343a', '#2f6fd8', '#3fa04a', '#ffd23a', '#9a4bd8', '#f08a2a', '#e8e0c8'][Math.floor(hash(i, s, o.v ? 5 : 1) * 7)];
        if (x + bw > 1.9) break;
        g.FY(x, fy, z0, bw, bh, col);
        g.FY(x, fy, z0 + bh - 2, bw, 1, shade(col, 1.4));
        x += bw + 0.012; i++;
      }
      g.FY(0.08, fy, z0 + 12, 1.84, 2, WOOD);
    }
  },
  archive(g) {
    for (const x of [0.05, 1.85]) for (const y of [0.05, 0.45]) g.B(x, y, 0, 0.08, 0.08, 46, '#6a7380');
    for (let s = 0; s < 4; s++) {
      const z = s * 12 + 1;
      g.B(0.05, 0.05, z, 1.9, 0.48, 1.5, '#8a939e');
      for (let i = 0; i < 4; i++) {
        if (hash(s, i) < 0.15) continue;
        const col = hash(i, s, 4) < 0.5 ? '#c89a5a' : '#b8884a';
        g.B(0.12 + i * 0.45, 0.1, z + 1.5, 0.38, 0.4, 8 + Math.floor(hash(i, s) * 2), col);
        g.FY(0.2 + i * 0.45, 0.5, z + 4, 0.2, 2, WHITE);
      }
    }
  },
  cabinet(g) {
    g.B(0.15, 0.18, 0, 0.7, 0.64, 32, '#9aa3ad');
    for (let i = 0; i < 3; i++) {
      g.FY(0.2, 0.82, 2 + i * 10, 0.6, 9, '#b6bec7');
      g.FY(0.42, 0.82, 7 + i * 10, 0.16, 1, DARK);
      g.FY(0.44, 0.82, 4 + i * 10, 0.12, 2, WHITE);
    }
  },
  reception(g) {
    g.B(0, 0.12, 0, 3, 0.8, 22, '#5a2a1a');
    g.FY(0.05, 0.92, 4, 2.9, 2, '#e8c46a');
    g.FY(0.05, 0.92, 16, 2.9, 2, '#e8c46a');
    for (let i = 0; i < 5; i++) g.FY(0.2 + i * 0.58, 0.92, 7, 0.4, 7, '#7a3a22');
    g.B(-0.04, 0.06, 22, 3.08, 0.92, 3, '#efe7d8', { top: '#fbf6ec' });
    flatMonitor(g, 1.9, 0.1, 25, 0, '#2a8a6a');
    // receptiebel
    g.B(0.6, 0.55, 25, 0.22, 0.22, 2, '#a87a2a');
    g.B(0.64, 0.59, 27, 0.14, 0.14, 4, '#ffcf4a', { outline: '#8a5a12' });
    g.B(1.2, 0.35, 25, 0.4, 0.3, 1, WHITE);
  },
  table(g, o) {
    g.B(0.38, 0.38, 0, 0.24, 0.24, 2, WOOD_D);
    g.B(0.46, 0.46, 2, 0.08, 0.08, 12, WOOD_D);
    g.B(0.15, 0.15, 14, 0.7, 0.7, 2, WOOD);
    if (o.f?.cake) {
      g.B(0.27, 0.27, 16, 0.46, 0.46, 2, WHITE);
      g.B(0.31, 0.31, 18, 0.38, 0.38, 6, '#f6c3d6', { top: '#fff0f6' });
      g.B(0.31, 0.31, 21, 0.38, 0.38, 1, '#c8346a', { outline: false });
      g.B(0.47, 0.47, 24, 0.06, 0.06, 4, '#ffffff', { outline: '#999' });
      g.px(0.5, 0.5, 30, '#ffcf4a', 2);
    } else {
      g.B(0.4, 0.4, 16, 0.16, 0.16, 5, '#2fb4ff');
    }
  },
  meeting(g) {
    g.B(0.35, 0.35, 0, 0.12, 0.12, 14, DARK); g.B(1.53, 1.53, 0, 0.12, 0.12, 14, DARK);
    g.B(1.53, 0.35, 0, 0.12, 0.12, 14, DARK); g.B(0.35, 1.53, 0, 0.12, 0.12, 14, DARK);
    g.B(0.1, 0.1, 14, 1.8, 1.8, 3, '#e8e2d2');
    g.B(0.6, 0.6, 17, 0.3, 0.4, 1, WHITE); g.B(1.1, 1.0, 17, 0.4, 0.3, 1, WHITE);
    g.B(1.3, 0.5, 17, 0.12, 0.12, 5, '#3fa04a');
  },
  lamp(g) {
    g.B(0.36, 0.36, 0, 0.28, 0.28, 2, DARK);
    g.B(0.47, 0.47, 2, 0.06, 0.06, 34, DARK);
    g.B(0.27, 0.27, 34, 0.46, 0.46, 10, '#ffe7a0', { top: '#fff6d0', outline: '#b89a4a' });
  },
  vending(g, o) {
    g.B(0.1, 0.12, 0, 0.8, 0.78, 48, '#c8343a');
    g.FY(0.16, 0.9, 14, 0.5, 30, '#1a1a22');
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) {
      const col = ['#ffd23a', '#2fb4ff', '#3fa04a', '#f070b0', '#ff8a2a'][Math.floor(hash(r, i) * 5)];
      g.FY(0.19 + i * 0.12, 0.9, 16 + r * 7, 0.08, 4, col);
    }
    g.FY(0.16, 0.9, 14, 0.5, 30, 'rgba(200,240,255,0.18)');
    g.FY(0.7, 0.9, 30, 0.14, 12, '#888');
    g.FY(0.72, 0.9, 38, 0.1, 2, o.frame ? '#6aff6a' : '#1a5a1a');
    g.FY(0.16, 0.9, 4, 0.5, 6, '#111');
    g.FY(0.12, 0.9, 45, 0.76, 2, '#ffcf4a');
  },
  coffee(g, o) {
    g.B(0.12, 0.15, 0, 0.76, 0.7, 18, '#d8d8d8');
    g.B(0.22, 0.22, 18, 0.56, 0.45, 18, DARK);
    g.FY(0.3, 0.67, 30, 0.38, 4, '#3a3a44');
    g.FY(0.35, 0.67, 31, 0.08, 2, '#e8384f');
    g.FY(0.5, 0.67, 31, 0.1, 2, '#6aff6a');
    g.B(0.4, 0.55, 18, 0.18, 0.16, 5, WHITE);
    for (let i = 0; i < 3; i++) {
      const z = 26 + ((o.frame * 3 + i * 5) % 14);
      g.px(0.48 + Math.sin(o.frame + i) * 0.05, 0.62, z, 'rgba(255,255,255,0.7)', 1);
    }
  },
  cooler(g, o) {
    g.B(0.3, 0.3, 0, 0.4, 0.4, 24, '#e8e8ec');
    g.FY(0.35, 0.7, 14, 0.12, 3, '#2fb4ff'); g.FY(0.52, 0.7, 14, 0.12, 3, '#e8384f');
    g.B(0.33, 0.33, 24, 0.34, 0.34, 15, 'rgba(110,190,240,0.75)', { top: 'rgba(170,220,255,0.9)', outline: '#3a7aa8' });
    g.px(0.45, 0.6, 26 + (o.frame * 3) % 12, '#ffffff', 1);
    g.px(0.55, 0.55, 28 + (o.frame * 5) % 10, '#ffffff', 1);
  },
  server(g, o) {
    g.B(0.1, 0.1, 0, 0.8, 0.8, 50, '#2a2d35');
    for (let r = 0; r < 8; r++) {
      g.FY(0.14, 0.9, 4 + r * 5.6, 0.72, 4, '#3a3e48');
      for (let i = 0; i < 5; i++) {
        const on = hash(r, i, o.frame) > 0.45;
        g.FY(0.18 + i * 0.12, 0.9, 5.5 + r * 5.6, 0.04, 1, on ? ['#6aff6a', '#ffcf4a', '#2fb4ff'][i % 3] : '#22303a');
      }
    }
  },
  car(g) {
    const body = '#f4f4f2', trim = '#e8384f';
    for (const [x, y] of [[0.45, 0.18], [2.2, 0.18], [0.45, 1.62], [2.2, 1.62]]) { g.B(x, y, 0, 0.42, 0.22, 10, '#1a1a1e'); }
    g.B(0.08, 0.28, 5, 2.84, 1.44, 15, body);
    g.FY(0.08, 1.72, 9, 2.84, 3, trim);
    g.FX(2.92, 0.28, 9, 1.44, 3, trim);
    g.FX(2.92, 0.36, 14, 0.3, 4, '#fff6a0'); g.FX(2.92, 1.34, 14, 0.3, 4, '#fff6a0');
    g.FX(2.92, 0.75, 12, 0.5, 5, '#3a3a40');
    g.B(0.75, 0.36, 20, 1.55, 1.28, 15, body);
    g.FY(0.85, 1.64, 22, 0.66, 11, '#5aa8d8'); g.FY(1.56, 1.64, 22, 0.66, 11, '#5aa8d8');
    g.FY(0.9, 1.64, 30, 0.2, 2, '#bfe6ff');
    g.FX(2.3, 0.46, 22, 1.08, 11, '#4a90c0');
    g.FY(1.52, 1.64, 22, 0.04, 13, body);
    g.FY(1.8, 1.72, 17, 0.14, 1, '#888');
    // L-bord op het dak
    g.B(1.35, 0.92, 35, 0.44, 0.12, 11, '#2a4fd8', { top: '#5a7aff' });
    g.wtext(1.57, 1.04, 41, 'L', '#ffffff');
  },
  // ---------- examenterrein (CCV) ----------
  // (wielen: zie wheel() onderaan dit object)
  truck(g) { // trekker-oplegger, cabine vooraan (+x)
    const CAB = '#ff8a2a', BOX = '#f4f4f2';
    for (const x of [0.6, 1.3, 3.5]) wheel(g, x, 0.25, 6);
    g.B(0.05, 0.6, 6, 2.95, 0.8, 3, DARK); // chassis
    g.B(0.05, 0.25, 9, 2.85, 1.5, 32, BOX);
    g.FY(0.05, 1.75, 13, 2.85, 4, CAB);
    g.FY(0.05, 1.75, 37, 2.85, 2, CAB);
    g.wtext(1.45, 1.75, 27, 'CCV', CAB, 2);
    g.FX(2.9, 0.25, 9, 1.5, 32, shade(BOX, 0.85));
    g.B(3.0, 0.28, 6, 0.95, 1.44, 26, CAB);
    g.FX(3.95, 0.36, 19, 1.28, 10, '#5aa8d8'); g.FX(3.95, 0.42, 26, 0.35, 2, '#bfe6ff');
    g.FY(3.15, 1.72, 19, 0.55, 9, '#5aa8d8');
    g.FX(3.95, 0.55, 8, 0.9, 7, '#3a3a40'); for (let i = 0; i < 3; i++) g.FX(3.95, 0.6, 9 + i * 2, 0.8, 1, '#6a6a72');
    g.FX(3.95, 0.32, 9, 0.2, 3, '#fff6a0'); g.FX(3.95, 1.48, 9, 0.2, 3, '#fff6a0');
    g.B(3.0, 0.3, 32, 0.9, 1.4, 3, shade(CAB, 0.85)); // dakspoiler
    g.B(2.95, 0.3, 26, 0.06, 0.06, 12, '#c0c0c8'); // uitlaat
    for (const x of [0.6, 1.3, 3.5]) wheel(g, x, 1.8, 6);
  },
  bus(g) { // touringcar
    const BODY = '#f4f4f2', STRIPE = '#2a6fd8';
    for (const x of [0.75, 3.15]) wheel(g, x, 0.25, 6);
    g.B(0.05, 0.25, 5, 3.9, 1.5, 34, BODY);
    g.FY(0.05, 1.75, 9, 3.9, 3, STRIPE);
    for (let i = 0; i < 6; i++) g.FY(0.25 + i * 0.58, 1.75, 21, 0.48, 12, '#5aa8d8');
    g.FY(0.05, 1.75, 34, 3.9, 2, STRIPE);
    g.FX(3.95, 0.3, 18, 1.4, 17, '#5aa8d8'); g.FX(3.95, 0.4, 30, 0.4, 2, '#bfe6ff');
    g.FX(3.95, 0.3, 8, 0.22, 3, '#fff6a0'); g.FX(3.95, 1.48, 8, 0.22, 3, '#fff6a0');
    g.FX(3.95, 0.7, 34, 0.6, 3, '#1a1a22'); // lijnbord
    g.FY(3.35, 1.75, 6, 0.45, 26, shade(BODY, 0.8)); // deur
    for (const x of [0.75, 3.15]) wheel(g, x, 1.8, 6);
  },
  tractor(g) { // trekker, motorkap vooraan (+x)
    const BODY = '#3fa04a', BODY_D = '#2a6a2a', RIM = '#ffd23a';
    // Maatvoering: romp en motorkap zijn even hoog (bovenkant TOP), even breed en
    // sluiten op x = CX op elkaar aan; de cabine staat precies op de romp.
    const TOP = 19, CAB = 13, X0 = 0.2, CX = 1.0, XF = 1.9, Y0 = 0.6, Y1 = 1.4;
    const tyre = (cx, y, r) => { wheel(g, cx, y - 0.14, r, '#0e0e10'); wheel(g, cx, y, r, RIM); };
    tyre(0.55, 0.4, 9); tyre(1.6, 0.5, 5);                                         // wielen aan de verre kant
    g.B(0.3, 0.75, 4, 1.55, 0.5, 4, DARK);                                           // chassis
    g.B(X0, Y0, 8, CX - X0, Y1 - Y0, TOP - 8, BODY, { outline: BODY_D });            // romp onder de cabine
    g.B(CX, Y0 + 0.05, 8, XF - CX, Y1 - Y0 - 0.1, TOP - 8 - 1, BODY, { outline: BODY_D }); // motorkap
    g.FX(XF, Y0 + 0.12, 9, Y1 - Y0 - 0.24, 7, '#1f3a22');                           // grille
    for (let i = 0; i < 3; i++) g.FX(XF, Y0 + 0.16, 10 + i * 2, Y1 - Y0 - 0.32, 1, '#4a7a4a');
    g.FX(XF, Y0 + 0.06, 14, 0.1, 2, '#fff6a0'); g.FX(XF, Y1 - 0.16, 14, 0.1, 2, '#fff6a0'); // koplampen
    g.B(1.35, 0.85, TOP - 1, 0.07, 0.07, 14, DARK);                                  // uitlaat
    // cabine: glas tussen vier stijlen, met stoel en stuur zichtbaar
    g.B(0.4, 0.8, TOP, 0.3, 0.4, 4, '#2e2f38'); g.B(0.35, 0.8, TOP + 4, 0.08, 0.4, 6, '#2e2f38');
    g.B(0.82, 0.95, TOP, 0.06, 0.06, 5, DARK); g.B(0.72, 0.9, TOP + 5, 0.2, 0.2, 1, DARK);
    const P4 = [[X0, Y0], [CX - 0.08, Y0], [X0, Y1 - 0.08], [CX - 0.08, Y1 - 0.08]];
    for (const [px, py] of P4) g.B(px, py, TOP, 0.08, 0.08, CAB, BODY_D, { outline: false });
    g.FY(X0 + 0.08, Y1, TOP, CX - X0 - 0.16, CAB, 'rgba(190,230,255,0.35)');
    g.FX(CX, Y0 + 0.08, TOP, Y1 - Y0 - 0.16, CAB, 'rgba(190,230,255,0.45)');
    g.B(X0 - 0.04, Y0 - 0.04, TOP + CAB, CX - X0 + 0.08, Y1 - Y0 + 0.08, 3, BODY, { outline: BODY_D }); // dak
    g.B(0.15, Y1, 16, 0.8, 0.2, 2, BODY_D);                                         // spatbord achter
    tyre(0.55, 1.75, 9); tyre(1.6, 1.5, 5);                                          // wielen aan de nabije kant
  },
  boat(g, o) { // dobbert zachtjes op het water
    const z = [0, 1, 2, 1][o.frame % 4];
    const HULL = '#f4f4f2', RED = '#e8384f';
    g.poly([P(2.6, 0.35, z), P(2.98, 1.0, z), P(2.6, 1.65, z), P(2.6, 1.65, z + 9), P(2.98, 1.0, z + 10), P(2.6, 0.35, z + 9)], shade(HULL, 0.78));
    g.B(0.15, 0.35, z, 2.45, 1.3, 9, HULL);
    g.FY(0.15, 1.65, z, 2.45, 3, RED);
    g.poly([P(2.6, 0.35, z + 9), P(2.98, 1.0, z + 10), P(2.6, 1.65, z + 9)], shade(HULL, 1.1));
    g.B(0.75, 0.6, z + 9, 1.05, 0.8, 11, WHITE);
    g.FY(0.9, 1.4, z + 13, 0.75, 5, '#5aa8d8'); g.FX(1.8, 0.7, z + 13, 0.6, 5, '#5aa8d8');
    g.B(0.7, 0.55, z + 20, 1.15, 0.9, 2, '#2a6fd8');
    g.B(1.2, 0.95, z + 22, 0.06, 0.06, 18, '#c0c0c8'); // antenne/mast
    g.B(1.26, 0.95, z + 34, 0.25, 0.03, 4, '#ff8a2a'); // vlaggetje
    g.FY(0.35, 1.65, z + 4, 0.25, 4, '#ff6a1a'); // reddingsboei
  },
  tree(g) {
    g.B(0.42, 0.42, 0, 0.16, 0.16, 16, WOOD_D);
    plantLeaves(g, 0.5, 0.5, 14, '#3f8f3a', 9, 0.38, 2);
    plantLeaves(g, 0.5, 0.5, 22, '#4fa848', 6, 0.26, 5);
  },
  cone(g) {
    g.B(0.25, 0.25, 0, 0.5, 0.5, 2, '#ff6a1a');
    g.B(0.36, 0.36, 2, 0.28, 0.28, 6, '#ff7a2a');
    g.B(0.39, 0.39, 8, 0.22, 0.22, 4, WHITE);
    g.B(0.42, 0.42, 12, 0.16, 0.16, 5, '#ff7a2a');
  },
  trafficlight(g, o) {
    g.B(0.44, 0.44, 0, 0.12, 0.12, 30, '#3a3a40');
    g.B(0.34, 0.38, 30, 0.32, 0.22, 22, '#1e1e22');
    const st = o.frame % 3;
    g.FY(0.42, 0.6, 45, 0.16, 4, st === 0 ? '#ff3a3a' : '#4a1515');
    g.FY(0.42, 0.6, 38.5, 0.16, 4, st === 1 ? '#ffd23a' : '#4a3a10');
    g.FY(0.42, 0.6, 32, 0.16, 4, st === 2 ? '#4aff6a' : '#103a18');
  },
  safe(g) {
    g.B(0.12, 0.12, 0, 0.76, 0.76, 26, '#4f555e');
    g.FY(0.18, 0.88, 3, 0.64, 20, '#5f6670');
    g.FY(0.42, 0.88, 11, 0.16, 6, '#c9cfd6'); g.FY(0.47, 0.88, 13, 0.06, 2, DARK);
    g.FY(0.66, 0.88, 10, 0.06, 8, '#ffcf4a');
  },
  piggy(g) {
    g.B(0.22, 0.22, 0, 0.56, 0.56, 12, '#e8e2d2');
    const pk = '#f5a3c0';
    for (const [x, y] of [[0.32, 0.38], [0.62, 0.38], [0.32, 0.58], [0.62, 0.58]]) g.B(x, y, 12, 0.08, 0.08, 3, shade(pk, 0.85));
    g.B(0.3, 0.36, 15, 0.42, 0.32, 9, pk);
    g.B(0.72, 0.42, 17, 0.1, 0.2, 5, pk);
    g.FX(0.82, 0.47, 18, 0.1, 3, '#d8708f');
    g.B(0.5, 0.5, 24, 0.12, 0.04, 2, DARK, { outline: false });
    g.B(0.4, 0.4, 25, 0.2, 0.04, 4, '#ffcf4a', { outline: '#a8781a' });
  },
  scales(g) {
    g.B(0.25, 0.25, 0, 0.5, 0.5, 12, '#e8e2d2');
    const gold = '#e8c46a';
    g.B(0.42, 0.42, 12, 0.16, 0.16, 16, gold);
    g.B(0.43, 0.43, 28, 0.14, 0.14, 6, '#f2d7a8');
    g.B(0.43, 0.43, 31, 0.14, 0.02, 1.5, DARK, { outline: false });
    g.B(0.15, 0.48, 34, 0.7, 0.04, 1.5, gold);
    g.B(0.13, 0.44, 26, 0.14, 0.14, 2, gold); g.B(0.73, 0.44, 26, 0.14, 0.14, 2, gold);
    g.line(...P(0.2, 0.5, 34), ...P(0.2, 0.5, 28), '#8a6a2a'); g.line(...P(0.8, 0.5, 34), ...P(0.8, 0.5, 28), '#8a6a2a');
  },
  exambed(g) {
    legs4(g, 0.1, 0.2, 1.8, 0.6, 12, METAL);
    g.B(0.05, 0.15, 12, 1.9, 0.7, 4, '#9ad0d8');
    g.B(0.3, 0.2, 16, 1.4, 0.6, 1, WHITE, { outline: false });
    g.B(0.08, 0.2, 16, 0.35, 0.6, 3, WHITE);
  },
  rope(g) {
    const gold = '#e8c46a';
    g.B(0.02, 0.42, 0, 0.16, 0.16, 2, gold); g.B(0.06, 0.46, 2, 0.08, 0.08, 16, gold); g.B(0.04, 0.44, 18, 0.12, 0.12, 2, '#ffe9a0');
    g.B(0.82, 0.42, 0, 0.16, 0.16, 2, gold); g.B(0.86, 0.46, 2, 0.08, 0.08, 16, gold); g.B(0.84, 0.44, 18, 0.12, 0.12, 2, '#ffe9a0');
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, x = 0.1 + t * 0.8, sag = Math.sin(t * Math.PI) * 5;
      g.px(x, 0.5, 15 - sag, '#b01a2a', 2);
    }
  },
  pedestal(g, o) {
    g.B(0.2, 0.2, 0, 0.6, 0.6, 3, '#e8e2d2');
    g.B(0.27, 0.27, 3, 0.46, 0.46, 16, '#f6f2e8');
    g.B(0.2, 0.2, 19, 0.6, 0.6, 3, '#e8e2d2');
    const bob = [0, 1, 2, 2, 1, 0][o.frame % 6];
    g.B(0.34, 0.46, 25 + bob, 0.32, 0.06, 14, '#ffcf4a', { outline: '#8a5a12', top: '#fff0a0' });
    const [lx, ly] = P(0.42, 0.52, 36 + bob);
    g.c.fillStyle = '#c8343a'; g.c.fillRect(Math.round(lx), Math.round(ly), 2, 8); g.c.fillRect(Math.round(lx), Math.round(ly) + 6, 6, 2);
    if (o.frame % 3 === 0) g.px(0.7, 0.4, 40 + bob, '#ffffff', 1);
    g.B(0.2, 0.2, 22, 0.6, 0.6, 26, 'rgba(200,240,255,0.18)', { outline: 'rgba(255,255,255,0.35)', top: 'rgba(255,255,255,0.25)' });
  },
  rug(g, o) {
    const c = o.v === 'blue' ? '#2f5fa8' : '#a82a3a';
    g.T(0, 0, 0.5, 3, 2, shade(c, 0.6));
    g.T(0.08, 0.08, 0.5, 2.84, 1.84, '#e8c46a');
    g.T(0.15, 0.15, 0.5, 2.7, 1.7, c);
    g.T(0.5, 0.5, 0.5, 2, 1, shade(c, 1.2));
    g.T(1, 0.75, 0.5, 1, 0.5, '#e8c46a');
  },
  boxes(g) {
    const c = '#c89a5a';
    g.B(0.12, 0.12, 0, 0.76, 0.76, 13, c);
    g.T(0.45, 0.12, 13, 0.1, 0.76, '#e8d2a0');
    g.B(0.22, 0.25, 13, 0.55, 0.5, 10, shade(c, 1.08));
    g.T(0.22, 0.45, 23, 0.55, 0.1, '#e8d2a0');
    g.FY(0.3, 0.75, 16, 0.25, 3, WHITE);
  },
  aquarium(g, o) {
    g.B(0.04, 0.15, 0, 1.92, 0.7, 14, WOOD_D);
    g.B(0.06, 0.17, 14, 1.88, 0.66, 2, '#d8c49a', { outline: false });
    // water
    g.B(0.06, 0.17, 16, 1.88, 0.66, 18, 'rgba(70,170,230,0.62)', { top: 'rgba(160,220,255,0.6)', outline: '#2a5a7a' });
    for (let i = 0; i < 5; i++) g.B(0.2 + i * 0.36, 0.5, 16, 0.08, 0.08, 6 + (i % 3) * 3, '#3fa04a', { outline: false });
    const fish = [['#ff8a2a', 0], ['#ffd23a', 3], ['#f070b0', 5]];
    fish.forEach(([col, off], i) => {
      const t = ((o.frame + off) % 8) / 8;
      const x = 0.2 + (i % 2 ? 1 - t : t) * 1.5;
      const [fx, fy] = P(x, 0.83, 22 + i * 4);
      g.c.fillStyle = col; g.c.fillRect(Math.round(fx), Math.round(fy), 4, 2); g.c.fillRect(Math.round(fx) + (i % 2 ? 4 : -1), Math.round(fy), 1, 2);
    });
    g.px(0.5, 0.83, 20 + (o.frame * 2) % 12, 'rgba(255,255,255,0.9)');
    g.B(0.02, 0.13, 34, 1.96, 0.74, 2, DARK);
  },
  lavalamp(g, o) {
    g.B(0.38, 0.38, 0, 0.24, 0.24, 6, '#9aa3ad');
    g.B(0.41, 0.41, 6, 0.18, 0.18, 18, 'rgba(255,90,140,0.7)', { top: 'rgba(255,150,190,0.8)', outline: '#7a1a3a' });
    const blobs = [[0.5, 8 + (o.frame * 2) % 12], [0.48, 20 - (o.frame * 2) % 10]];
    for (const [x, z] of blobs) { g.px(x, 0.58, z, '#ffd23a', 2); }
    g.B(0.41, 0.41, 24, 0.18, 0.18, 3, '#9aa3ad');
  },
  arcade(g, o) {
    const c = '#3a2a8a';
    g.B(0.1, 0.15, 0, 0.8, 0.7, 48, c);
    g.FY(0.12, 0.85, 2, 0.76, 20, shade(c, 0.8));
    g.B(0.1, 0.85, 20, 0.8, 0.14, 3, '#1e1e22');
    g.px(0.3, 0.92, 24, '#e8384f', 2); g.px(0.6, 0.92, 24, '#2fb4ff', 2); g.px(0.7, 0.92, 24, '#ffd23a', 2);
    g.FY(0.16, 0.85, 25, 0.68, 16, '#05050a');
    // pong!
    const t = o.frame / 4;
    g.FY(0.2, 0.85, 30, 0.03, 5, '#fff'); g.FY(0.78, 0.85, 31, 0.03, 5, '#fff');
    g.FY(0.25 + t * 0.48, 0.85, 29 + (o.frame % 2) * 4, 0.04, 2, '#6aff6a');
    g.FY(0.48, 0.85, 26, 0.02, 14, 'rgba(255,255,255,0.3)');
    g.FY(0.12, 0.85, 42, 0.76, 6, o.frame % 2 ? '#ff4aa8' : '#ff8ad0');
    g.FX(0.9, 0.2, 8, 0.6, 30, '#ff4aa8');
    g.FX(0.9, 0.3, 12, 0.4, 20, '#ffd23a');
  },
  jukebox(g, o) {
    const c = '#a83a2a';
    g.B(0.1, 0.2, 0, 0.8, 0.6, 30, c);
    g.B(0.18, 0.24, 30, 0.64, 0.52, 6, c);
    g.B(0.3, 0.3, 36, 0.4, 0.4, 3, shade(c, 1.1));
    const cols = ['#ff4aa8', '#ffd23a', '#2fb4ff', '#6aff6a'];
    g.FY(0.16, 0.8, 4, 0.68, 4, '#e8c46a');
    for (let i = 0; i < 4; i++) g.FY(0.18 + i * 0.17, 0.8, 9, 0.08, 18, cols[(i + o.frame) % 4]);
    g.FY(0.3, 0.8, 28, 0.4, 5, '#2a1a10');
    g.FY(0.34, 0.8, 30, 0.32, 1, '#ffe9a0');
  },
  lectern(g) {
    g.B(0.3, 0.3, 0, 0.4, 0.45, 22, WOOD_D);
    g.FY(0.36, 0.75, 6, 0.28, 10, WOOD);
    g.B(0.24, 0.22, 22, 0.52, 0.6, 3, WOOD);
    g.B(0.35, 0.32, 25, 0.3, 0.35, 1, WHITE);
    g.B(0.62, 0.3, 25, 0.04, 0.04, 9, DARK); g.B(0.6, 0.28, 34, 0.08, 0.08, 3, '#555');
  },
  schooldesk(g, o) {
    legs4(g, 0.12, 0.12, 0.76, 0.56, 12, METAL);
    g.B(0.08, 0.08, 12, 0.84, 0.64, 2, '#e8e2d2');
    flatMonitor(g, 0.22, 0.06, 14, o.frame, '#3fa04a');
    g.B(0.3, 0.78, 0, 0.4, 0.2, 9, METAL, { outline: '#555' });
    g.B(0.25, 0.74, 9, 0.5, 0.24, 2, '#3a4a78');
  },
  copier(g, o) {
    g.B(0.1, 0.12, 0, 0.8, 0.76, 22, '#d8d8d0');
    g.FY(0.15, 0.88, 3, 0.7, 6, '#b8b8b0'); g.FY(0.15, 0.88, 11, 0.7, 6, '#b8b8b0');
    g.B(0.1, 0.12, 22, 0.8, 0.76, 3, '#7a7a80');
    g.B(0.6, 0.6, 25, 0.25, 0.2, 2, '#3a3a44');
    g.px(0.75, 0.68, 27.5, o.frame ? '#6aff6a' : '#2a6a2a', 2);
    g.FX(0.9, 0.3, 12, 0.4, 2, WHITE);
  },
  magnifier(g) {
    g.B(0.3, 0.3, 0, 0.4, 0.4, 3, DARK);
    g.B(0.46, 0.46, 3, 0.08, 0.08, 20, '#8a5a2a');
    const [cx, cy] = P(0.5, 0.5, 34);
    const ctx = g.c;
    for (let a = 0; a < 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      ctx.fillStyle = '#e8c46a'; ctx.fillRect(Math.round(cx + Math.cos(t) * 9), Math.round(cy + Math.sin(t) * 10), 2, 2);
    }
    ctx.fillStyle = 'rgba(190,230,255,0.45)';
    for (let y = -8; y <= 8; y++) { const w = Math.floor(Math.sqrt(64 - y * y) * 0.95); ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); }
    ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(cx - 4), Math.round(cy - 5), 2, 2);
  },
  cake(g, o) { DRAW.table(g, { ...o, f: { cake: true } }); },
  counter(g) {
    g.B(0.04, 0.1, 0, 1.92, 0.8, 18, '#f2f2f2');
    for (let i = 0; i < 3; i++) { g.FY(0.1 + i * 0.62, 0.9, 2, 0.56, 14, '#e2e2e2'); g.FY(0.3 + i * 0.62, 0.9, 13, 0.16, 1, '#888'); }
    g.B(0, 0.06, 18, 2, 0.88, 3, '#4a4a52');
    g.B(0.3, 0.25, 21, 0.5, 0.45, 1, '#9aa3ad', { outline: false });
    g.B(0.5, 0.15, 21, 0.06, 0.06, 7, METAL);
    g.B(1.3, 0.3, 21, 0.25, 0.25, 7, '#e8384f');
  },
  fridge(g) {
    g.B(0.1, 0.14, 0, 0.8, 0.72, 46, '#f4f4f2');
    g.FY(0.12, 0.86, 30, 0.76, 1, '#bbb');
    g.FY(0.75, 0.86, 18, 0.05, 8, '#9aa3ad'); g.FY(0.75, 0.86, 34, 0.05, 6, '#9aa3ad');
    g.FY(0.25, 0.86, 38, 0.08, 3, '#ffd23a'); g.FY(0.4, 0.86, 36, 0.1, 4, '#2fb4ff'); g.FY(0.3, 0.86, 22, 0.15, 5, '#f070b0');
  },
  discoball(g, o) {
    g.line(...P(0.5, 0.5, 120), ...P(0.5, 0.5, 84), '#666');
    const [cx, cy] = P(0.5, 0.5, 78);
    const ctx = g.c;
    for (let y = -6; y <= 6; y++) {
      const w = Math.round(Math.sqrt(36 - y * y));
      for (let x = -w; x <= w; x++) {
        const h = hash(x + 9, y + 9, o.frame);
        ctx.fillStyle = h > 0.85 ? '#ffffff' : h > 0.5 ? '#c8ccd8' : h > 0.2 ? '#8a90a0' : '#5a6070';
        ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  },
  trophy(g) {
    g.B(0.12, 0.12, 0, 0.76, 0.76, 42, WOOD_D);
    g.FY(0.16, 0.88, 3, 0.68, 36, '#3a2414');
    for (let s = 0; s < 3; s++) {
      g.FY(0.16, 0.88, 4 + s * 12, 0.68, 1, WOOD);
      const cx = 0.25 + (s % 2) * 0.2;
      g.FY(cx, 0.88, 5 + s * 12, 0.12, 2, '#a87a2a'); g.FY(cx + 0.03, 0.88, 7 + s * 12, 0.06, 2, '#ffcf4a'); g.FY(cx - 0.01, 0.88, 9 + s * 12, 0.14, 4, '#ffcf4a');
      g.FY(cx + 0.3, 0.88, 5 + s * 12, 0.1, 6, ['#c0c0c8', '#cd7f32', '#ffcf4a'][s]);
    }
    g.FY(0.16, 0.88, 3, 0.68, 36, 'rgba(200,240,255,0.15)');
  },
  printer3d(g, o) {
    g.B(0.12, 0.12, 0, 0.76, 0.76, 20, '#6a4ad8');
    g.FY(0.2, 0.88, 4, 0.3, 12, '#2a2a3a');
    for (let i = 0; i < 3; i++) g.FY(0.58, 0.88, 5 + i * 4, 0.2, 2, ['#6aff6a', '#ffd23a', '#ff4a4a'][(i + o.frame) % 3]);
    g.B(0.46, 0.46, 20, 0.08, 0.08, 6, METAL);
    const on = o.frame % 2 === 0;
    g.B(0.36, 0.36, 26, 0.28, 0.28, 10, on ? '#fff6a0' : '#d8d0a0', { outline: on ? '#c8a82a' : '#8a8a6a' });
    if (on) { g.px(0.2, 0.2, 38, '#fff6a0'); g.px(0.8, 0.3, 40, '#fff6a0'); g.px(0.5, 0.5, 44, '#fff6a0'); }
  },
  phonebooth(g) {
    const c = '#1a8a9a';
    g.B(0.08, 0.08, 0, 0.84, 0.84, 54, c);
    g.FY(0.16, 0.92, 4, 0.68, 38, 'rgba(180,230,255,0.75)');
    g.FX(0.92, 0.16, 4, 0.68, 38, 'rgba(150,210,240,0.75)');
    for (const z of [16, 28]) { g.FY(0.16, 0.92, z, 0.68, 1, c); g.FX(0.92, 0.16, z, 0.68, 1, c); }
    g.FY(0.16, 0.92, 45, 0.68, 6, '#f2f2f2');
    g.FX(0.92, 0.16, 45, 0.68, 6, '#e2e2e2');
  },
};
DRAW.chair.front = DRAW.chair_front;

// ===================================================================== MUUR
// Getekend in het frame van de RECHTERmuur (vlak y=0), u = positie langs muur.
// Voor de linkermuur wordt gespiegeld.
const WD = {
  window(g, o, len = 1) {
    g.B(0.06, 0, 0, len - 0.12, 0.1, 34, WHITE);
    g.FY(0.12, 0.1, 3, len - 0.24, 28, '#7ec8f0');
    g.FY(0.12, 0.1, 18, len - 0.24, 13, '#9fd8f8');
    g.FY(0.2, 0.1, 24, 0.22, 2, '#ffffff'); g.FY(0.28, 0.1, 26, 0.16, 2, '#ffffff');
    if (len > 1) { g.FY(0.9, 0.1, 21, 0.3, 2, '#ffffff'); g.FY(1.0, 0.1, 23, 0.2, 2, '#ffffff'); }
    g.FY(len / 2 - 0.03, 0.1, 3, 0.06, 28, WHITE);
    g.FY(0.12, 0.1, 16, len - 0.24, 2, WHITE);
    g.B(0.02, 0, -3, len - 0.04, 0.22, 3, '#e8e2d2');
  },
  window2(g, o) { WD.window(g, o, 2); },
  poster(g, o) {
    const v = o.v || 'motiv';
    g.B(0.12, 0, 0, 0.76, 0.05, 30, WHITE, { outline: '#555' });
    const F = (x, z, w, h, c) => g.FY(0.16 + x, 0.05, 2 + z, w, h, c);
    if (v === 'stop') {
      F(0.04, 0, 0.6, 26, '#f6f2e8');
      F(0.16, 7, 0.36, 14, '#d82a2a'); F(0.12, 10, 0.44, 8, '#d82a2a');
      F(0.17, 12, 0.34, 4, WHITE);
    } else if (v === 'car') {
      F(0.04, 0, 0.6, 26, '#ffd23a');
      F(0.12, 8, 0.44, 6, '#e8384f'); F(0.2, 14, 0.26, 5, '#e8384f'); F(0.22, 15, 0.1, 3, '#9fd8f8');
      F(0.14, 6, 0.08, 3, DARK); F(0.44, 6, 0.08, 3, DARK);
      F(0.1, 20, 0.48, 2, DARK);
    } else if (v === 'cbr') { // roze rijbewijs uit de jaren 90
      F(0.04, 0, 0.6, 26, '#f6b8c8');
      F(0.08, 13, 0.22, 10, '#e8dcd0'); F(0.12, 16, 0.14, 5, '#a8714a');
      for (let i = 0; i < 4; i++) F(0.34, 20 - i * 3, 0.26, 1, '#8a4a5a');
      F(0.08, 3, 0.52, 6, '#fbd8e0'); F(0.1, 5, 0.3, 2, '#c84a6a');
    } else if (v === 'chart') {
      F(0.04, 0, 0.6, 26, WHITE);
      [6, 10, 8, 15, 19].forEach((h, i) => F(0.08 + i * 0.11, 3, 0.07, h, ['#2fb4ff', '#ff8a2a', '#3fa04a', '#9a4bd8', '#e8384f'][i]));
      F(0.06, 2, 0.56, 1, DARK);
    } else if (v === 'employee') {
      F(0.04, 0, 0.6, 26, '#ffe9a0');
      F(0.2, 8, 0.28, 12, '#f1c27d'); F(0.2, 17, 0.28, 4, '#5a3820'); F(0.16, 3, 0.36, 6, '#2fb4ff');
      F(0.5, 20, 0.06, 4, '#e8384f');
    } else if (v === 'campagne') { // campagneposter: megafoon op CBR-roze
      F(0.04, 0, 0.6, 26, '#ff5a8a');
      F(0.04, 0, 0.6, 5, '#1a64a8');
      F(0.1, 12, 0.08, 5, DARK); F(0.18, 11, 0.08, 7, '#ffd23a'); F(0.26, 10, 0.08, 9, '#ffd23a'); F(0.34, 9, 0.08, 11, '#ffd23a');
      F(0.46, 12, 0.04, 5, WHITE); F(0.53, 10, 0.04, 9, WHITE);
      F(0.08, 21, 0.5, 2, WHITE); F(0.14, 2, 0.4, 1, WHITE);
    } else { // motiv: bergen + zon
      F(0.04, 0, 0.6, 26, '#2a2347');
      F(0.04, 10, 0.6, 16, '#3a4fd8'); F(0.42, 18, 0.1, 4, '#ffd23a');
      F(0.08, 8, 0.24, 8, '#6a6a7a'); F(0.14, 14, 0.12, 4, '#6a6a7a'); F(0.28, 8, 0.32, 6, '#8a8a9a');
      F(0.12, 3, 0.44, 2, '#ffd23a');
    }
  },
  clock(g, o) {
    const [cx, cy] = P(0.5, 0.04, 8);
    const ctx = g.c;
    for (let y = -8; y <= 8; y++) {
      const w = Math.round(Math.sqrt(64 - y * y) * 0.55);
      ctx.fillStyle = Math.abs(y) > 6 || false ? DARK : WHITE;
      ctx.fillRect(Math.round(cx - w), Math.round(cy + y + w * 0.0), w * 2, 1);
    }
    ctx.fillStyle = DARK;
    for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(t) * 5), Math.round(cy + Math.sin(t) * 8 + Math.cos(t) * 2.6), 1, 1); }
    const ang = (o.frame / 4) * Math.PI * 2;
    line(ctx, cx, cy, cx + Math.sin(ang) * 3.5, cy - Math.cos(ang) * 6, '#c8343a');
    line(ctx, cx, cy, cx + 2, cy - 3, DARK);
  },
  whiteboard(g) {
    g.B(0.05, 0, 0, 1.9, 0.08, 30, '#b8bec6');
    g.FY(0.1, 0.08, 2, 1.8, 26, '#fbfbf8');
    const ctx = g.c;
    const s = (x0, z0, x1, z1, c) => line(ctx, ...P(x0, 0.08, z0), ...P(x1, 0.08, z1), c);
    s(0.2, 22, 0.7, 22, '#2a4fd8'); s(0.2, 18, 0.9, 18, '#2a4fd8'); s(0.2, 14, 0.6, 14, '#2a4fd8');
    s(1.0, 6, 1.2, 14, '#e8384f'); s(1.2, 14, 1.4, 9, '#e8384f'); s(1.4, 9, 1.7, 22, '#e8384f');
    s(0.2, 8, 0.8, 8, '#3fa04a');
    g.B(0.4, 0.08, -1, 1.2, 0.18, 2, '#9aa3ad');
  },
  eyechart(g) {
    g.B(0.1, 0, 0, 0.8, 0.05, 40, WHITE, { outline: '#888' });
    const rows = [[1, 5], [2, 4], [3, 3], [4, 2], [5, 1.4]];
    rows.forEach(([n, s], r) => {
      for (let i = 0; i < n; i++) {
        const w = s * 0.03 + 0.02;
        const x = 0.5 - (n * (w + 0.04)) / 2 + i * (w + 0.04);
        g.FY(x, 0.05, 32 - r * 7 - s, w, Math.max(1, Math.round(s * 1.2)), DARK);
      }
    });
    g.FY(0.15, 0.05, 2, 0.7, 1, '#e8384f');
  },
  noticeboard(g) {
    g.B(0.05, 0, 0, 1.9, 0.06, 28, WOOD_D);
    g.FY(0.1, 0.06, 2, 1.8, 24, '#c8925a');
    const notes = [[0.2, 12, '#ffffff'], [0.55, 15, '#ffe680'], [0.95, 9, '#a8e0ff'], [1.35, 13, '#ffb8d0'], [0.7, 3, '#ffffff'], [1.3, 3, '#c8ffb8']];
    notes.forEach(([x, z, c], i) => {
      g.FY(x, 0.06, z, 0.3, 9, c);
      g.FY(x + 0.04, 0.06, z + 6, 0.2, 1, '#888'); g.FY(x + 0.04, 0.06, z + 4, 0.16, 1, '#888');
      g.FY(x + 0.13, 0.06, z + 8, 0.04, 1, ['#e8384f', '#2fb4ff', '#3fa04a'][i % 3]);
    });
  },
  tvscreen(g, o) {
    g.B(0.05, 0, 0, 1.9, 0.1, 26, '#1a1a1e');
    g.FY(0.12, 0.1, 3, 1.76, 20, o.v === 'code' ? '#061a0a' : '#0a1a3a');
    if (o.v === 'news') {
      // nieuwsuitzending: presentator, koppen en een lopende tickerbalk
      g.FY(0.12, 0.1, 3, 1.76, 20, '#14285a');
      g.FY(0.3, 0.1, 7, 0.36, 6, '#2fb4ff'); g.FY(0.4, 0.1, 13, 0.16, 5, '#f1c27d'); g.FY(0.4, 0.1, 17, 0.16, 2, '#5a3820');
      g.FY(0.85, 0.1, 18, 0.5, 3, '#d82a2a');
      for (let i = 0; i < 3; i++) g.FY(0.85, 0.1, 14 - i * 3, 0.9 - i * 0.2, 1, '#cfe3ff');
      g.FY(0.12, 0.1, 3, 1.76, 3, '#d82a2a');
      for (let i = 0; i < 4; i++) g.FY(0.16 + ((i * 0.45 + o.frame * 0.11) % 1.6), 0.1, 4, 0.2, 1, WHITE);
    } else if (o.v === 'code') {
      for (let i = 0; i < 6; i++) g.FY(0.2 + hash(i, o.frame) * 0.3, 0.1, 19 - i * 3, 0.3 + hash(i, 2, o.frame) * 0.8, 1, '#3aff6a');
    } else {
      // wachtrij-dashboard
      g.FY(0.18, 0.1, 18, 0.5, 3, '#ffd23a');
      const bars = [5, 9, 6, 12, 8, 4];
      bars.forEach((h, i) => g.FY(0.2 + i * 0.13, 0.1, 5, 0.08, Math.max(2, (h + o.frame * (i % 2 ? 1 : -1) + 12) % 13), i % 2 ? '#2fb4ff' : '#6aff6a'));
      g.FY(1.1, 0.1, 9, 0.6, 9, '#13306a');
      const n = ['3', '7', '2', '5'][o.frame % 4];
      // aantal wachtenden ("WACHT" past niet op het schermpje)
      const [x, y] = P(1.32, 0.1, 15);
      pixelText(g.c, n, x, y, '#ffffff', 2);
    }
  },
  projscreen(g, o) {
    g.B(0, 0, 44, 3, 0.15, 4, DARK);
    g.FY(0.12, 0.1, 6, 2.76, 38, '#fafaf6');
    if (o.v === 'signs') {
      const ctx = g.c;
      const [x1, y1] = P(0.6, 0.1, 32); ctx.fillStyle = '#2a4fd8'; ctx.fillRect(Math.round(x1) - 5, Math.round(y1) - 5, 11, 11); ctx.fillStyle = WHITE; ctx.fillRect(Math.round(x1) - 2, Math.round(y1) - 1, 5, 3);
      const [x2, y2] = P(1.5, 0.1, 30); ctx.fillStyle = '#d82a2a'; ctx.fillRect(Math.round(x2) - 5, Math.round(y2) - 5, 11, 11); ctx.fillStyle = WHITE; ctx.fillRect(Math.round(x2) - 4, Math.round(y2) - 1, 9, 3);
      const [x3, y3] = P(2.3, 0.1, 28); ctx.fillStyle = '#ffd23a'; poly(ctx, [[x3, y3 - 6], [x3 + 6, y3 + 5], [x3 - 6, y3 + 5]]); ctx.fillStyle = DARK; ctx.fillRect(Math.round(x3), Math.round(y3) - 2, 1, 4);
    } else {
      const slide = o.frame % 4;
      g.FY(0.3, 0.1, 36, 1.2, 3, ['#ff8a2a', '#2fb4ff', '#3fa04a', '#9a4bd8'][slide]);
      for (let i = 0; i < 4; i++) g.FY(0.3, 0.1, 29 - i * 5, 0.6 + hash(i, slide) * 1.5, 2, '#9aa3ad');
      g.FY(2.1, 0.1, 12, 0.5, 18, ['#ffd2a8', '#b8e6ff', '#c8ffb8', '#e0d0ff'][slide]);
    }
    g.FY(0.12, 0.1, 6, 2.76, 2, '#cfcfc8');
  },
  painting(g) {
    g.B(0.1, 0, 0, 0.8, 0.07, 26, '#c8a03a', { outline: '#7a5a12' });
    g.FY(0.15, 0.07, 3, 0.7, 20, '#8ad0f0');
    g.FY(0.15, 0.07, 3, 0.7, 7, '#4a9a3a');
    g.FY(0.3, 0.07, 10, 0.12, 6, '#2a6a2a'); g.FY(0.33, 0.07, 6, 0.04, 4, '#5a3a1a');
    g.FY(0.6, 0.07, 17, 0.12, 3, '#ffd23a');
    g.FY(0.5, 0.07, 10, 0.25, 4, '#d8d0c0');
  },
  banner(g, o) {
    const team = o.v === 'CCV' ? ['#ff8a2a', '#b4501a'] : ['#2fb4ff', '#1a64a8'];
    g.B(0.05, 0, 34, 0.9, 0.12, 2, '#e8c46a');
    g.FY(0.15, 0.08, 0, 0.7, 34, team[0]);
    g.FY(0.15, 0.08, 0, 0.7, 3, team[1]);
    g.FY(0.15, 0.08, 31, 0.7, 2, team[1]);
    g.wtext(0.5, 0.08, 22, o.v || '', WHITE);
    g.FY(0.42, 0.08, 8, 0.16, 6, '#ffffff');
  },
  keyrack(g) {
    g.B(0.1, 0, 0, 0.8, 0.06, 18, WOOD);
    for (let i = 0; i < 5; i++) {
      g.FY(0.16 + i * 0.14, 0.06, 13, 0.03, 2, '#888');
      g.FY(0.15 + i * 0.14, 0.06, 6, 0.05, 6, ['#ffcf4a', '#c0c0c8', '#ff8a2a', '#2fb4ff', '#c0c0c8'][i]);
    }
  },
  shelf(g) {
    g.B(0.05, 0, 0, 0.9, 0.3, 2, WOOD);
    g.B(0.15, 0.05, 2, 0.2, 0.2, 8, '#c0643a');
    plantLeaves(g, 0.25, 0.15, 6, '#3fa04a', 5, 0.15, 3);
    g.B(0.5, 0.05, 2, 0.08, 0.2, 9, '#c8343a'); g.B(0.6, 0.05, 2, 0.08, 0.2, 10, '#2f6fd8'); g.B(0.7, 0.05, 2, 0.08, 0.2, 8, '#ffd23a');
  },
  plaque(g, o) {
    const text = o.f?.label || '';
    const len = Math.max(2, Math.ceil((pixelTextWidth(text) + 10) / 16));
    g.B(0, 0, 0, len, 0.08, 13, '#2b2347', { outline: '#120c24' });
    g.FY(0.06, 0.08, 1, len - 0.12, 1, '#e8c46a'); g.FY(0.06, 0.08, 11, len - 0.12, 1, '#e8c46a');
    g.wtext(len / 2, 0.08, 6.5, text, '#ffcf4a');
  },
  wallphone(g) {
    g.B(0.3, 0, 0, 0.4, 0.12, 18, '#f2f0ea');
    g.B(0.25, 0.12, 6, 0.14, 0.1, 12, '#e8384f');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.FY(0.45 + j * 0.07, 0.12, 4 + i * 3, 0.04, 1, '#888');
    for (let z = 0; z < 8; z++) g.px(0.32 + (z % 2) * 0.03, 0.22, 5 - z, '#c8343a');
  },
};

// ===================================================================== sprite cache
const spriteCache = new Map();
export function furniSprite(f, frame = 0, layer = 'main') {
  const m = meta(f.type);
  const fr = m.anim ? frame % m.anim : 0;
  const key = `${f.type}|${f.wall || ''}|${f.v || ''}|${f.label || ''}|${f.r ? 1 : 0}|${f.back ? 1 : 0}|${f.cake ? 1 : 0}|${fr}|${layer}|${f.x || 0},${f.y || 0}`;
  let s = spriteCache.get(key);
  if (s) return s;
  const o = { v: f.v, frame: fr, f, back: f.back };
  if (m.wall) {
    const fn = WD[f.type];
    s = makeSprite((c) => fn && fn(G(c), o), f.wall === 'L');
  } else {
    const fn = layer === 'front' ? DRAW[f.type]?.front : DRAW[f.type];
    s = makeSprite((c) => fn && fn(G(c), o), !!f.r);
  }
  spriteCache.set(key, s);
  return s;
}
export const hasFront = (f) => !!(DRAW[f.type]?.front && f.back);
