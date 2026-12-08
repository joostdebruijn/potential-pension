// Het "hotel view": het Pension bij avond, waar je incheckt.
import { P, box, topQuad, faceY, faceX, poly, shade, hash, line } from './iso.js';
import { avatarSprite } from './avatar.js';
import { randomLook } from '/shared/looks.js';


export class HotelView {
  constructor(canvas, neonEl) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.neon = neonEl;
    // De weg ligt op y 6..8 (middenstreep op 7, stoepen op 5 en 8). Rechts rijden:
    // naar rechts (+x) op de baan aan de voorkant (7.5), naar links op de achterste baan (6.5).
    this.cars = [
      { x: -14, lane: 7.5, v: 2.4, col: '#f4f4f2', l: true },
      { x: 4, lane: 6.5, v: -3.1, col: '#e8384f' },
      { x: 18, lane: 7.5, v: 2.0, col: '#2f8fff' },
    ];
    this.walkers = [];
    this.running = true;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.t0 = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }
  stop() { this.running = false; }
  resize() {
    const Z = this.Z = innerHeight >= 1050 ? 3 : 2;
    const W = Math.ceil(innerWidth / Z), H = Math.ceil(innerHeight / Z);
    this.cv.width = W; this.cv.height = H;
    this.cv.style.width = `${W * Z}px`; this.cv.style.height = `${H * Z}px`;
    this.ctx.imageSmoothingEnabled = false;
    // gebouw links van het midden, check-in venster rechts
    const narrow = innerWidth < 900;
    this.ox = Math.round(narrow ? W * 0.5 : W * 0.3);
    this.oy = Math.round(Math.max(H * 0.56, 225));
    this.buildStatic();
    if (this.neon) {
      const [nx, ny] = P(2.5, 2, 172);
      this.neon.style.left = `${(this.ox + nx) * Z}px`;
      this.neon.style.top = `${(this.oy + ny) * Z - this.neon.offsetHeight - 6}px`;
    }
  }
  buildStatic() {
    const W = this.cv.width, H = this.cv.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    // lucht in banden (dither)
    const bands = ['#120d2a', '#1a1338', '#241846', '#311c52', '#43215c', '#5a2a64', '#7a3a6a', '#9a4a6a'];
    const horizon = this.oy + 30;
    for (let y = 0; y < horizon; y++) {
      const t = (y / horizon) * (bands.length - 1);
      const i = Math.floor(t), fr = t - i;
      for (let px = 0; px < W; px++) {
        const useNext = fr > 0.5 ? ((px + y) % 2 === 0 || fr > 0.8) : ((px + y) % 2 === 0 && fr > 0.3);
        x.fillStyle = bands[Math.min(bands.length - 1, i + (useNext ? 1 : 0))];
        x.fillRect(px, y, 1, 1);
      }
    }
    // maan
    const mx = Math.round(W * 0.82), my = Math.round(H * 0.14);
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      const d = dx * dx + dy * dy;
      if (d <= 81) { x.fillStyle = (dx + 4) ** 2 + (dy + 2) ** 2 < 70 && d > 40 ? '#fff6d8' : '#ffe9a8'; if ((dx - 3) ** 2 + (dy + 3) ** 2 < 6) x.fillStyle = '#e8d290'; x.fillRect(mx + dx, my + dy, 1, 1); }
    }
    // skyline in de verte
    for (let px = 0; px < W; px += 1) {
      const bw = 6 + Math.floor(hash(Math.floor(px / 9)) * 10);
      const bh = 14 + Math.floor(hash(Math.floor(px / bw), 3) * 34);
      x.fillStyle = '#1f1638';
      x.fillRect(px, horizon - bh, 1, bh);
      if (px % 3 === 0 && hash(px, 7) < 0.25) { x.fillStyle = hash(px, 9) < 0.5 ? '#ffd27a' : '#6a5a9a'; x.fillRect(px, horizon - bh + 3 + Math.floor(hash(px, 2) * (bh - 6)), 1, 1); }
    }
    // grond
    x.fillStyle = '#1b2a22'; x.fillRect(0, horizon, W, H - horizon);
    x.save(); x.translate(this.ox, this.oy);
    for (let ty = -14; ty < 16; ty++) for (let tx = -16; tx < 22; tx++) {
      let col;
      if (ty === 6 || ty === 7) col = hash(tx, ty) < 0.5 ? '#3a3a44' : '#36363f';
      else if (ty === 5 || ty === 8) col = (tx + ty) % 2 ? '#8a8a96' : '#7e7e8a';
      else if (tx >= -1 && tx <= 6 && ty >= -1 && ty <= 4) col = (tx + ty) % 2 ? '#a89a86' : '#9a8c78';
      else col = hash(tx, ty, 4) < 0.5 ? '#244a32' : '#1f4029';
      topQuad(x, tx, ty, 0, 1, 1, col);
    }
    // middenstreep
    for (let tx = -16; tx < 22; tx++) topQuad(x, tx + 0.1, 6.95, 0, 0.5, 0.1, '#e8d27a');
    this.drawBuilding(x);
    x.restore();
    this.bg = c;
  }
  drawBuilding(x) {
    // de toren
    const wall = '#d8b488', wallR = '#a88660';
    box(x, 0, 0, 0, 5, 4, 160, wall, { right: wallR, top: '#8a3a3a', outline: '#2a1a12' });
    // dakrand + bord-steun
    box(x, -0.1, -0.1, 160, 5.2, 4.2, 5, '#8a2a3a', { top: '#a83a4a' });
    box(x, 1.2, 1.5, 165, 2.6, 0.2, 18, '#2a1a32');
    // banden tussen verdiepingen
    for (let i = 1; i < 6; i++) { faceY(x, 0, 4, i * 26, 5, 2, '#b89468'); faceX(x, 5, 0, i * 26, 4, 2, '#8a6a48'); }
    this.windows = [];
    for (let fl = 1; fl < 6; fl++) {
      for (let i = 0; i < 6; i++) this.windows.push({ side: 'L', u: 0.25 + i * 0.8, z: fl * 26 + 7, seed: fl * 13 + i });
      for (let i = 0; i < 5; i++) this.windows.push({ side: 'R', u: 0.25 + i * 0.75, z: fl * 26 + 7, seed: fl * 31 + i });
    }
    // ingang
    box(x, 1.6, 4, 0, 1.8, 0.6, 30, '#6a2a2a', { outline: '#2a1a12' });
    faceY(x, 1.8, 4.6, 0, 1.4, 22, '#2a1a24');
    faceY(x, 2.0, 4.6, 0, 1.0, 20, '#ffd890');
    faceY(x, 2.48, 4.6, 0, 0.04, 20, '#6a4a2a');
    // luifel met strepen
    for (let i = 0; i < 6; i++) box(x, 1.4 + i * 0.37, 4.2, 30, 0.37, 1.2, 3, i % 2 ? '#f2f0ea' : '#c8343a', { outline: '#3a1a1a' });
    // lantaarns en planten
    for (const tx of [1.1, 3.9]) { box(x, tx, 4.8, 0, 0.2, 0.2, 18, '#2a2a30'); box(x, tx - 0.05, 4.75, 18, 0.3, 0.3, 6, '#ffe08a', { outline: '#8a6a1a' }); }
    // alleen bomen vóór of naast het gebouw: wat erachter staat zou over de gevel heen getekend worden
    for (const [tx, ty] of [[-0.8, 3.5], [5.6, 0.3], [5.6, 2.2], [5.6, 4.0]]) this.tree(x, tx, ty);
  }
  tree(x, tx, ty) {
    box(x, tx + 0.4, ty + 0.4, 0, 0.2, 0.2, 14, '#5a3a1a');
    for (let k = 0; k < 4; k++) box(x, tx + 0.1 + k * 0.04, ty + 0.1 + k * 0.04, 12 + k * 7, 0.8 - k * 0.08, 0.8 - k * 0.08, 8, k % 2 ? '#2f7a3a' : '#3f9a4a', { outline: '#14361a' });
  }
  drawWindows(c, now) {
    for (const w of this.windows) {
      const lit = hash(w.seed, Math.floor(now / 4000 + w.seed * 0.37)) > 0.35;
      const col = lit ? (hash(w.seed, 2) < 0.2 ? '#ffb0d8' : '#ffd890') : '#2a2440';
      if (w.side === 'L') { faceY(c, w.u, 4, w.z, 0.45, 12, '#3a2a22'); faceY(c, w.u + 0.04, 4, w.z + 1, 0.37, 10, col); faceY(c, w.u + 0.04, 4, w.z + 5, 0.37, 1, '#3a2a22'); }
      else { faceX(c, 5, w.u, w.z, 0.45, 12, '#2a1e18'); faceX(c, 5, w.u + 0.04, w.z + 1, 0.37, 10, lit ? shade(col, 0.85) : col); faceX(c, 5, w.u + 0.04, w.z + 5, 0.37, 1, '#2a1e18'); }
    }
  }
  loop(now) {
    if (!this.running) return;
    const c = this.ctx, dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    c.drawImage(this.bg, 0, 0);
    // sterren
    for (let i = 0; i < 60; i++) {
      const sx = Math.floor(hash(i, 1) * this.cv.width), sy = Math.floor(hash(i, 2) * this.oy * 0.9);
      if (Math.sin(now / 500 + i * 1.7) > 0.4) { c.fillStyle = '#fff'; c.fillRect(sx, sy, 1, 1); }
      else if (hash(i, 3) > 0.5) { c.fillStyle = '#8a7ab8'; c.fillRect(sx, sy, 1, 1); }
    }
    // wolkjes
    for (let i = 0; i < 4; i++) {
      const cx = ((now / 1000) * (2 + i) + hash(i, 5) * this.cv.width) % (this.cv.width + 80) - 40, cy = 10 + i * 14;
      c.fillStyle = 'rgba(200,170,230,0.18)';
      c.fillRect(Math.round(cx), cy, 34, 4); c.fillRect(Math.round(cx) + 6, cy - 3, 18, 3); c.fillRect(Math.round(cx) + 22, cy - 2, 9, 2);
    }
    c.save(); c.translate(this.ox, this.oy);
    this.drawWindows(c, now);
    // voetgangers die inchecken (lopen over de achterste stoep, dus vóór de auto's tekenen)
    if (!this.nextWalker || now > this.nextWalker) {
      this.nextWalker = now + 2500 + Math.random() * 3500;
      const fromLeft = Math.random() < 0.5;
      this.walkers.push({ x: fromLeft ? -12 : 16, y: 5.0, tx: 2.5, look: randomLook(), phase: 0 }); // midden op de stoep (y 5..6)
    }
    this.walkers = this.walkers.filter((w) => {
      const sp = 1.6 * dt;
      let dir;
      if (w.phase === 0) { const d = w.tx - w.x; if (Math.abs(d) < sp) { w.x = w.tx; w.phase = 1; } else w.x += Math.sign(d) * sp; dir = d > 0 ? 1 : 3; }
      else { w.y -= sp; dir = 0; if (w.y < 4.6) return false; }
      const s = avatarSprite(w.look, null, dir, 'walk', Math.floor(now / 110));
      const [sx, sy] = P(w.x + 0.5, w.y + 0.5);
      c.drawImage(s.canvas, Math.round(sx - s.ax), Math.round(sy - s.ay));
      return true;
    });
    // auto's: achterste baan eerst
    for (const car of [...this.cars].sort((a, b) => a.lane - b.lane)) {
      car.x += car.v * dt;
      if (car.x > 24) car.x = -18; if (car.x < -18) car.x = 24;
      this.drawCar(c, car);
    }
    c.restore();
    requestAnimationFrame((t) => this.loop(t));
  }
  drawCar(c, car) {
    const x = car.x, y = car.lane;
    box(c, x, y - 0.35, 3, 1.6, 0.7, 7, car.col, { outline: '#14101a' });
    box(c, x + 0.35, y - 0.3, 10, 0.8, 0.6, 6, car.col, { outline: '#14101a' });
    faceY(c, x + 0.4, y + 0.3, 11, 0.7, 4, '#7ac8f0');
    faceX(c, x + 1.15, y - 0.25, 11, 0.5, 4, '#5aa0d0');
    const fr = car.v > 0;
    faceX(c, x + 1.6, y - 0.3, 5, 0.18, 2, fr ? '#fff6a0' : '#e8384f'); faceX(c, x + 1.6, y + 0.15, 5, 0.18, 2, fr ? '#fff6a0' : '#e8384f');
    if (car.l) box(c, x + 0.65, y - 0.05, 16, 0.2, 0.08, 5, '#2a4fd8', { outline: '#0a1a5a' });
    // koplamp-bundel
    if (fr) poly(c, [P(x + 1.6, y - 0.3, 2), P(x + 3.2, y - 0.6, 0), P(x + 3.2, y + 0.6, 0), P(x + 1.6, y + 0.3, 2)], 'rgba(255,246,160,0.08)');
  }
}
