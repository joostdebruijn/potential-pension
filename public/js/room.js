// De kamer-renderer: vloer, muren, deuren, meubels, avatars, ballonnen.
import { P, WALL_H, rgb, shade, hash, poly, line, spriteHit } from './iso.js';
import { furniSprite, hasFront } from './furni.js';
import { avatarSprite, headDataURL } from './avatar.js';
import { meta, footprint } from '/shared/catalog.js';
import { TEAMS, canEnter, terrainAt } from '/shared/world.js';

const STEP_MS = 330;
const DOOR_H = 48;
const PAD = 24;

// ------------------------------------------------------------ patronen
function floorColor(f, x, y, fx, fy, tx, ty) {
  const { style, c1, c2 } = f;
  switch (style) {
    case 'checker': {
      const base = (tx + ty) % 2 ? c2 : c1;
      if (fx < 0.04 || fy < 0.04) return shade(base, 0.88);
      return base;
    }
    case 'wood': {
      const plank = Math.floor(y * 4);
      const off = (plank % 3) * 0.37;
      const seg = Math.floor(x * 0.75 + off);
      const v = hash(plank, seg, 7);
      const base = v < 0.33 ? c1 : v < 0.66 ? c2 : shade(c1, 1.06);
      if ((y * 4) % 1 < 0.1) return shade(c2, 0.72);
      if (((x * 0.75 + off) % 1) < 0.025) return shade(c2, 0.7);
      return hash(Math.floor(x * 40), Math.floor(y * 40), 3) < 0.04 ? shade(base, 0.92) : base;
    }
    case 'tiles': {
      if (fx < 0.06 || fy < 0.06) return c2;
      return hash(tx, ty, 2) < 0.2 ? shade(c1, 0.96) : c1;
    }
    case 'carpet': {
      const h = hash(Math.floor(x * 32), Math.floor(y * 32), 5);
      return h < 0.18 ? c2 : h > 0.95 ? shade(c1, 1.12) : c1;
    }
    case 'asphalt': {
      const h = hash(Math.floor(x * 32), Math.floor(y * 32), 9);
      if (Math.abs(y - 4.5) < 0.05 && (x % 1) < 0.6) return '#e8e2b0';
      return h < 0.2 ? c2 : h > 0.93 ? shade(c1, 1.25) : c1;
    }
    case 'terrain': return terrainColor(f, x, y, fx, fy, tx, ty);
    default: return c1;
  }
}

// Buiten: gras, asfalt, water en een houten steiger (zie terrainAt in shared/world.js)
function terrainColor(f, x, y, fx, fy, tx, ty) {
  const kind = terrainAt(f, tx, ty);
  const n = hash(Math.floor(x * 32), Math.floor(y * 32), 11);
  if (kind === 'asphalt') {
    // witte parkeervakken langs de achterkant
    if (ty === 0 && fx < 0.06 && tx % 2 === 0) return '#e8e2d2';
    return n < 0.2 ? '#4b4e54' : n > 0.93 ? '#6c7078' : '#55585e';
  }
  if (kind === 'water') {
    const wave = Math.sin(x * 9 + y * 3) + Math.sin(y * 11 - x * 2);
    if (wave > 1.85) return '#bfe6ff';
    return n < 0.25 ? '#2f7fc8' : '#3a8fd8';
  }
  if (kind === 'planks') {
    if ((x * 4) % 1 < 0.1) return '#6a4424';
    return hash(Math.floor(x * 4), ty, 5) < 0.5 ? '#b98552' : '#a8743f';
  }
  // gras, met hier en daar een bloemetje
  if (n > 0.985) return hash(tx, ty, 2) < 0.5 ? '#ffe680' : '#ffffff';
  return n < 0.3 ? f.c2 : n > 0.9 ? shade(f.c1, 1.12) : f.c1;
}

// Buiten: een houten hek met daarboven lucht en wolkjes
function skyColor(w, t, z, H) {
  if (z < 22) {
    const u = (t * 4) % 1;
    if (z === 7 || z === 16) return '#6a4424';
    if (u < 0.12) return z < 18 ? '#5a3a1e' : null; // kier tussen de planken
    if (z >= 20) return null;
    return u < 0.55 ? '#a8743f' : '#98683a';
  }
  // wolkjes: om de ~3 tegels een paar overlappende ellipsen
  for (let k = Math.floor(t / 3) - 1; k <= Math.floor(t / 3) + 1; k++) {
    if (hash(k, 3, 9) < 0.3) continue;
    const ct = k * 3 + 0.8 + hash(k, 1, 9) * 1.4, cz = 50 + hash(k, 2, 9) * 22;
    for (const [dt, dz, r] of [[0, 0, 1], [-0.45, -2, 0.7], [0.5, -2, 0.75], [0.15, 3, 0.65]]) {
      const u = (t - ct - dt) / (0.55 * r), v = (z - cz - dz) / (5 * r);
      if (u * u + v * v < 1) return v > 0.35 ? '#ffffff' : '#eef6ff';
    }
  }
  const k = Math.min(1, (z - 22) / (H - 22));
  return shade(w.c1, 1.12 - k * 0.3);
}

function wallColor(w, t, z, H) {
  const { style, c1, c2, trim } = w;
  if (style === 'sky') return skyColor(w, t, z, H) ?? skyColor(w, t, 23, H);
  if (z < 4) return shade(c2 || c1, 0.7);
  if (z < 5) return shade(c2 || c1, 0.9);
  if (z >= H - 3) return shade(c1, 1.12);
  switch (style) {
    case 'stripes': return Math.floor(t * 4) % 2 ? c2 : c1;
    case 'wainscot':
      if (z < 30) { if ((t * 2) % 1 < 0.06) return shade(c2, 0.8); return c2; }
      if (z < 33) return trim || shade(c1, 1.3);
      return c1;
    case 'brick': {
      const row = Math.floor(z / 6), off = row % 2 ? 0.25 : 0;
      if (z % 6 === 0 || ((t + off) * 2) % 1 < 0.06) return c2;
      return hash(row, Math.floor((t + off) * 2), 1) < 0.3 ? shade(c1, 0.94) : c1;
    }
    case 'dots': {
      const ci = Math.floor(t * 16), zi = z + (Math.floor(ci / 6) % 2) * 5;
      return ci % 6 === 3 && zi % 10 === 5 ? c2 : c1;
    }
    case 'panel': {
      if (z < 34) {
        const u = (t * 2) % 1;
        if (z === 8 || z === 28 || (u < 0.08 || u > 0.92)) return shade(c2, 1.15);
        return c2;
      }
      if (z < 37) return trim || shade(c1, 1.3);
      return (t * 8) % 1 < 0.1 ? shade(c1, 0.92) : c1;
    }
    default: return c1;
  }
}

// ------------------------------------------------------------ static layer
function buildStatic(room) {
  const { w, h } = room;
  const W = (w + h) * 16 + PAD * 2, Hc = (w + h) * 8 + WALL_H + PAD * 2 + 16;
  const ox = h * 16 + PAD, oy = WALL_H + PAD + 6;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = Hc;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, Hc);
  const D = img.data;
  const set = (px, py, col, a = 255) => {
    if (px < 0 || py < 0 || px >= W || py >= Hc) return;
    const [r, g, b] = rgb(col); const i = (py * W + px) * 4;
    D[i] = r; D[i + 1] = g; D[i + 2] = b; D[i + 3] = a;
  };
  const doorTiles = new Set(room.doors.map((d) => `${d.tile.x},${d.tile.y}`));
  // vloer
  for (let py = oy - 2; py < oy + (w + h) * 8 + 2; py++) {
    for (let px = ox - h * 16 - 1; px < ox + w * 16 + 1; px++) {
      const rx = px - ox + 0.5, ry = py - oy + 0.5;
      const x = (ry / 8 + rx / 16) / 2, y = (ry / 8 - rx / 16) / 2;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const tx = Math.floor(x), ty = Math.floor(y), fx = x - tx, fy = y - ty;
      let col;
      if (doorTiles.has(`${tx},${ty}`)) col = fx < 0.12 || fy < 0.12 || fx > 0.88 || fy > 0.88 ? '#3a2a1a' : (hash(Math.floor(x * 20), Math.floor(y * 20)) < 0.3 ? '#6a3a2a' : '#7a4a32');
      else col = floorColor(room.floor, x, y, fx, fy, tx, ty);
      // subtiele schaduw langs de muren
      if (x < 0.35 || y < 0.35) col = shade(col, 0.9);
      set(px, py, col);
    }
  }
  // vloerdikte aan de voorkant
  for (let px = ox - h * 16; px < ox + w * 16; px++) {
    const rx = px - ox + 0.5;
    const bottom = Math.min(rx / 2 + 16 * h, 16 * w - rx / 2);
    const row = oy + Math.ceil(bottom - 0.5);
    const left = rx < (w - h) * 16;
    const base = shade(room.floor.c1, left ? 0.55 : 0.4);
    for (let k = 0; k < 7; k++) set(px, row + k, k === 0 ? shade(base, 1.3) : base);
  }
  // muren
  const H = WALL_H;
  const wall = room.wall;
  const doorsL = room.doors.filter((d) => d.wall === 'L'), doorsR = room.doors.filter((d) => d.wall === 'R');
  const drawWall = (side) => {
    const len = side === 'L' ? h : w;
    const doors = side === 'L' ? doorsL : doorsR;
    for (let i = 0; i < len * 16; i++) {
      const px = side === 'L' ? ox - 1 - i : ox + i;
      const t = (i + 0.5) / 16;
      const baseRow = oy + Math.ceil(t * 8 - 0.5) - 1;
      for (let z = 0; z < H + 3; z++) {
        const py = baseRow - z;
        let col;
        if (z >= H) { if (wall.style === 'sky') continue; col = z === H + 2 ? shade(wall.c1, 0.6) : shade(wall.c1, 1.35); }
        else {
          col = wallColor(wall, t, z, H);
          const d = doors.find((dd) => t >= dd.t && t < dd.t + 1);
          if (d && z < DOOR_H) {
            const u = t - d.t;
            if (u < 0.09 || u > 0.91 || z >= DOOR_H - 4) col = z >= DOOR_H - 4 ? '#f0e6cc' : (u < 0.09 ? '#e2d6b8' : '#c8ba98');
            else col = z < 3 ? '#3a2a1a' : `rgb(${18 + z},${12 + z * 0.6},${30 + z})`;
          }
        }
        if (side === 'R') col = shade(col, 0.86);
        set(px, py, col);
      }
    }
    // eindkap
    if (wall.style === 'sky') return;
    const endPx = side === 'L' ? ox - len * 16 - 1 : ox + len * 16;
    const endRow = oy + len * 8 - 1;
    for (let z = 0; z < H + 3; z++) for (let k = 0; k < 2; k++) set(side === 'L' ? endPx - k : endPx + k, endRow - z + (side === 'L' ? 1 : 1), shade(wall.c1, 0.55));
  };
  drawWall('L'); drawWall('R');
  ctx.putImageData(img, 0, 0);
  return { canvas: cv, ox, oy };
}

// ------------------------------------------------------------ RoomView
export class RoomView {
  constructor(canvas, overlay, opts = {}) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.overlay = overlay;
    this.opts = opts;
    this.zoom = opts.zoom || 2;
    this.pan = { x: 0, y: 0 };
    this.players = new Map();
    this.room = null;
    this.mouse = null;
    this.hoverTile = null;
    this.myTeam = null; this.meId = null; this.phase = 'lobby';
    this.clueKeys = new Set(); this.foundKeys = new Set();
    this.labels = new Map();
    this.bubbles = [];
    this.effects = [];
    this.denied = null;
    this.bubbleLayer = document.createElement('div'); this.bubbleLayer.className = 'bubbles';
    this.labelLayer = document.createElement('div'); this.labelLayer.className = 'labels';
    overlay.append(this.labelLayer, this.bubbleLayer);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (!opts.passive) this.bindInput();
    setInterval(() => this.driftBubbles(), 5200);
  }

  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    this.cssW = r.width; this.cssH = r.height;
    if (this.opts.autoZoom) this.zoom = this.fitZoom();
    this.canvas.width = Math.ceil(r.width / this.zoom);
    this.canvas.height = Math.ceil(r.height / this.zoom);
    this.canvas.style.width = `${this.canvas.width * this.zoom}px`;
    this.canvas.style.height = `${this.canvas.height * this.zoom}px`;
    this.ctx.imageSmoothingEnabled = false;
  }
  fitZoom() {
    if (!this.room) return 2;
    const { w, h } = this.room;
    const rw = (w + h) * 16 + 40, rh = (w + h) * 8 + WALL_H + (this.opts.passive ? 34 : 60);
    const z = Math.min(this.cssW / rw, this.cssH / rh);
    if (this.opts.passive) return Math.max(1, Math.min(3, Math.floor(z * 2) / 2));
    return Math.max(1, Math.min(3, Math.floor(z)));
  }
  setZoom(z) { this.opts.autoZoom = false; this.zoom = Math.max(1, Math.min(4, z)); this.resize(); this.layoutBubbles(); }

  // ---------------------------------------------------- kamer laden
  setRoom(room, players = []) {
    this.room = room;
    this.static = buildStatic(room);
    this.pan = { x: 0, y: 0 };
    this.players.clear();
    this.labelLayer.innerHTML = ''; this.labels.clear();
    for (const p of players) this.addPlayer(p);
    this.bubbleLayer.innerHTML = ''; this.bubbles = [];
    this.effects = [];
    // deur-labels
    for (const d of room.doors) {
      const el = document.createElement('div');
      el.className = 'door-label';
      el.textContent = d.label || '';
      this.labelLayer.append(el);
      this.labels.set(`door:${d.id}`, { el, door: d });
    }
    if (this.opts.autoZoom) this.resize();
  }

  addPlayer(p) {
    const old = this.players.get(p.id);
    const a = { ...p, fx: p.x, fy: p.y, t0: 0 };
    this.players.set(p.id, a);
    if (!old) {
      const el = document.createElement('div');
      el.className = 'name-label' + (p.id === this.meId ? ' me' : '') + (p.bot ? ' bot' : '');
      this.labelLayer.append(el);
      a.labelEl = el;
    } else a.labelEl = old.labelEl;
    this.refreshLabel(a);
    if (!old) this.effects.push({ type: 'poof', x: p.x, y: p.y, t: performance.now() });
  }
  refreshLabel(a) {
    if (!a.labelEl) return;
    a.labelEl.textContent = a.name;
    a.labelEl.style.setProperty('--tc', a.team ? TEAMS[a.team].color : a.bot ? '#ffcf4a' : '#d0d0d0');
  }
  removePlayer(id) {
    const a = this.players.get(id);
    if (a?.labelEl) a.labelEl.remove();
    this.players.delete(id);
  }
  movePlayer(m) {
    const a = this.players.get(m.id);
    if (!a) return;
    const now = performance.now();
    const pos = this.renderPos(a, now);
    a.fx = pos.x; a.fy = pos.y; a.t0 = now;
    a.x = m.x; a.y = m.y; a.dir = m.dir; a.sit = m.sit;
    if (a.action === 'dance' && (a.fx !== a.x || a.fy !== a.y)) a.action = null;
  }
  updPlayer(u) {
    const a = this.players.get(u.id);
    if (!a) return;
    for (const k of ['action', 'sit', 'dir', 'look', 'motto', 'team']) if (k in u) a[k] = u[k];
    this.refreshLabel(a);
  }
  renderPos(a, now) {
    const t = a.t0 ? Math.min(1, (now - a.t0) / STEP_MS) : 1;
    return { x: a.fx + (a.x - a.fx) * t, y: a.fy + (a.y - a.fy) * t, moving: t < 1 };
  }

  // ---------------------------------------------------- coördinaten
  origin() {
    const { w, h } = this.room;
    const cx = (w - h) * 8, cy = ((w + h) * 8 - WALL_H) / 2 + 6;
    return [Math.round(this.canvas.width / 2 - cx + this.pan.x), Math.round(this.canvas.height / 2 - cy + this.pan.y - 10)];
  }
  toScreen(x, y, z = 0) { const [ox, oy] = this.origin(); const [a, b] = P(x, y, z); return [a + ox, b + oy]; }
  toTile(sx, sy) {
    const [ox, oy] = this.origin();
    const rx = sx - ox, ry = sy - oy;
    return { x: Math.floor((ry / 8 + rx / 16) / 2), y: Math.floor((ry / 8 - rx / 16) / 2) };
  }
  eventPos(e) {
    const r = this.canvas.getBoundingClientRect();
    return [Math.floor((e.clientX - r.left) / this.zoom), Math.floor((e.clientY - r.top) / this.zoom)];
  }
  walkable(x, y) {
    const r = this.room;
    if (!r || x < 0 || y < 0 || x >= r.w || y >= r.h) return false;
    for (const f of r.furni) {
      const m = meta(f.type);
      if (m.wall || m.walk) continue;
      if (f.untilStart && !(this.phase === 'lobby' || this.phase === 'countdown')) continue;
      const fp = footprint(f);
      if (x >= f.x && x < f.x + fp.w && y >= f.y && y < f.y + fp.d) return !!m.seat;
    }
    return true;
  }

  // ---------------------------------------------------- input
  bindInput() {
    const cv = this.canvas;
    let down = null;
    cv.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y, drag: false };
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      this.mouse = this.eventPos(e);
      if (!down && this.opts.onHover) this.opts.onHover(this.pick(...this.mouse) || (this.pickDoor(...this.mouse) ? { kind: 'door', d: this.pickDoor(...this.mouse) } : null), e);
      if (down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.drag && Math.hypot(dx, dy) > 6) down.drag = true;
        if (down.drag) { this.pan.x = down.px + dx / this.zoom; this.pan.y = down.py + dy / this.zoom; }
      }
    });
    cv.addEventListener('pointerleave', () => { this.mouse = null; this.opts.onHover?.(null); });
    cv.addEventListener('pointerup', (e) => {
      const d = down; down = null;
      if (!d || d.drag) return;
      const [sx, sy] = this.eventPos(e);
      this.handleClick(sx, sy);
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.setZoom(this.zoom + (e.deltaY < 0 ? 1 : -1));
    }, { passive: false });
  }

  handleClick(sx, sy) {
    const hit = this.pick(sx, sy);
    if (hit?.kind === 'avatar') return this.opts.onAvatar?.(hit.a);
    if (hit?.kind === 'furni') {
      const f = hit.f;
      if (meta(f.type).seat && !this.clueKeys.has(f.key) && !f.info) return this.opts.onTile?.(f.x, f.y);
      return this.opts.onFurni?.(f);
    }
    const door = this.pickDoor(sx, sy);
    if (door) return this.opts.onTile?.(door.tile.x, door.tile.y, door);
    const t = this.toTile(sx, sy);
    if (this.walkable(t.x, t.y)) {
      this.effects.push({ type: 'target', x: t.x, y: t.y, t: performance.now() });
      this.opts.onTile?.(t.x, t.y);
    }
  }

  pickDoor(sx, sy) {
    for (const d of this.room.doors) {
      const pts = d.wall === 'L'
        ? [P(0, d.t, DOOR_H), P(0, d.t + 1, DOOR_H), P(0, d.t + 1, 0), P(0, d.t, 0)]
        : [P(d.t, 0, DOOR_H), P(d.t + 1, 0, DOOR_H), P(d.t + 1, 0, 0), P(d.t, 0, 0)];
      const [ox, oy] = this.origin();
      const xs = pts.map((p) => p[0] + ox), ys = pts.map((p) => p[1] + oy);
      if (sx >= Math.min(...xs) && sx <= Math.max(...xs) && sy >= Math.min(...ys) && sy <= Math.max(...ys)) {
        // binnen de scheve rechthoek?
        const t = d.wall === 'L' ? -(sx - ox) / 16 : (sx - ox) / 16;
        const top = oy + t * 8 - DOOR_H, bot = oy + t * 8;
        if (t >= d.t && t <= d.t + 1 && sy >= top && sy <= bot) return d;
      }
    }
    return null;
  }

  pick(sx, sy) {
    const list = this.lastDrawn || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (!e.sprite || e.noPick) continue;
      if (spriteHit(e.sprite, sx - e.dx, sy - e.dy)) return e;
    }
    return null;
  }

  // ---------------------------------------------------- ballonnen
  bubble(msg) {
    const a = this.players.get(msg.id);
    const el = document.createElement('div');
    el.className = `bubble ${msg.channel === 'team' ? 'team' : ''} ${msg.bot ? 'bot' : ''}`;
    if (msg.team) el.style.setProperty('--tc', TEAMS[msg.team].color);
    const img = document.createElement('img');
    img.src = headDataURL(msg.look || a?.look || {}, a?.kind || 'human');
    const b = document.createElement('b'); b.textContent = `${msg.name}: `;
    const s = document.createElement('span'); s.textContent = msg.text;
    el.append(img, b, s);
    this.bubbleLayer.append(el);
    let x = this.cssW / 2;
    if (a) { const pos = this.renderPos(a, performance.now()); x = this.toScreen(pos.x + 0.5, pos.y + 0.5)[0] * this.zoom; }
    const bub = { el, x, lift: 0 };
    bub.w = el.offsetWidth; bub.h = el.offsetHeight || 30;
    for (const o of this.bubbles) o.lift += bub.h + 6; // ruimte maken voor de nieuwe ballon
    this.bubbles.push(bub);
    this.layoutBubbles();
  }
  driftBubbles() { if (!this.bubbles.length) return; for (const o of this.bubbles) o.lift += 30; this.layoutBubbles(); }
  layoutBubbles() {
    const base = Math.max(120, Math.min(250, this.cssH * 0.3));
    this.bubbles = this.bubbles.filter((o) => {
      const y = base - o.lift;
      if (y < (this.opts.passive ? -10 : 64)) { o.el.remove(); return false; }
      const w = o.w || 180;
      const x = Math.max(8, Math.min(this.cssW - w - 8, o.x - w / 2));
      o.el.style.transform = `translate(${x}px, ${y}px)`;
      o.el.style.opacity = y < (this.opts.passive ? 30 : 100) ? 0.45 : 1;
      return true;
    });
  }

  flashDoor(doorId) {
    const d = this.room.doors.find((x) => x.id === doorId);
    if (d) this.denied = { d, t: performance.now() };
  }

  // ---------------------------------------------------- tekenen
  render(now = performance.now()) {
    const ctx = this.ctx, cv = this.canvas;
    if (!this.room) return;
    ctx.fillStyle = this.opts.bg || '#0d0a18';
    ctx.fillRect(0, 0, cv.width, cv.height);
    this.drawBackdrop(ctx, now);
    const [ox, oy] = this.origin();
    ctx.drawImage(this.static.canvas, ox - this.static.ox, oy - this.static.oy);
    const frame = Math.floor(now / 260);
    const lobbyLocked = this.phase === 'lobby' || this.phase === 'countdown';

    // hover-tegel
    if (this.mouse && !this.opts.passive) {
      const t = this.toTile(...this.mouse);
      if (this.walkable(t.x, t.y)) this.diamond(ctx, t.x, t.y, 'rgba(255,255,255,0.9)', true);
      this.hoverTile = t;
    }
    // disco!
    if (this.disco) this.drawDisco(ctx, now);

    // effecten op de vloer
    this.effects = this.effects.filter((e) => now - e.t < 700);
    for (const e of this.effects) if (e.type === 'target') {
      const a = 1 - (now - e.t) / 700;
      this.diamond(ctx, e.x, e.y, `rgba(255,207,74,${a})`, true);
    }

    const items = [];
    // muur-items
    const wallItems = [];
    for (const f of this.room.furni) {
      const m = meta(f.type);
      if (!m.wall) continue;
      const s = furniSprite(f, frame);
      const [sx, sy] = f.wall === 'L' ? this.toScreen(0, f.t, f.z) : this.toScreen(f.t, 0, f.z);
      wallItems.push({ kind: 'furni', f, sprite: s, dx: sx - s.ax, dy: sy - s.ay });
    }
    // vloer-items en avatars
    const flats = [], over = [];
    for (const f of this.room.furni) {
      const m = meta(f.type);
      if (m.wall) continue;
      if (f.untilStart && !lobbyLocked) continue;
      const fp = footprint(f);
      const s = furniSprite(f, frame);
      const [sx, sy] = this.toScreen(f.x, f.y);
      const e = { kind: 'furni', f, sprite: s, dx: sx - s.ax, dy: sy - s.ay, x0: f.x, x1: f.x + fp.w, y0: f.y, y1: f.y + fp.d, sum: f.x + f.y + (fp.w + fp.d) / 2 };
      if (f.type === 'rug') { flats.push(e); continue; }
      if (f.type === 'discoball') { over.push(e); continue; }
      items.push(e);
      if (hasFront(f)) {
        const s2 = furniSprite(f, frame, 'front');
        items.push({ ...e, sprite: s2, dx: sx - s2.ax, dy: sy - s2.ay, sum: e.sum + 0.3, front: true, noPick: true });
      }
    }
    for (const a of this.players.values()) {
      const pos = this.renderPos(a, now);
      let pose = 'stand', fr = 0;
      if (pos.moving) { pose = 'walk'; fr = Math.floor(now / 95); }
      else if (a.sit) pose = 'sit';
      else if (a.action === 'dance') { pose = 'dance'; fr = Math.floor(now / 170); }
      else if (a.action === 'wave') { pose = 'wave'; fr = Math.floor(now / 220); }
      const s = avatarSprite(a.look || {}, a.team, a.dir ?? 2, pose, fr, a.kind);
      const lift = pose === 'sit' ? (a.kind === 'cat' ? 0 : 6) : 0;
      const [sx, sy] = this.toScreen(pos.x + 0.5, pos.y + 0.5, lift);
      a.screen = [sx, sy];
      items.push({ kind: 'avatar', a, sprite: s, dx: sx - s.ax, dy: sy - s.ay, x0: pos.x + 0.3, x1: pos.x + 0.7, y0: pos.y + 0.3, y1: pos.y + 0.7, sum: pos.x + pos.y + 1.05 });
    }
    const ordered = [...wallItems, ...flats, ...depthSort(items), ...over];
    // schaduwen onder avatars
    for (const e of items) if (e.kind === 'avatar') this.shadow(ctx, e.a);
    for (const e of ordered) ctx.drawImage(e.sprite.canvas, e.dx, e.dy);
    this.lastDrawn = ordered;

    // glinsters op infokaart-meubels
    for (const e of [...wallItems, ...items]) {
      if (e.kind !== 'furni' || e.front) continue;
      if (!this.clueKeys.has(e.f.key)) continue;
      if (this.foundKeys.has(e.f.key)) this.check(ctx, e.dx + e.sprite.w / 2, e.dy - 4);
      else this.sparkle(ctx, e, now);
    }
    // geweigerde deur
    if (this.denied && now - this.denied.t < 900) {
      const d = this.denied.d;
      const a = 0.6 * (1 - (now - this.denied.t) / 900) * (Math.floor(now / 90) % 2 ? 1 : 0.4);
      const pts = (d.wall === 'L'
        ? [P(0, d.t, DOOR_H), P(0, d.t + 1, DOOR_H), P(0, d.t + 1, 0), P(0, d.t, 0)]
        : [P(d.t, 0, DOOR_H), P(d.t + 1, 0, DOOR_H), P(d.t + 1, 0, 0), P(d.t, 0, 0)]).map(([x, y]) => [x + ox, y + oy]);
      poly(ctx, pts, `rgba(255,40,60,${a})`);
    }
    // poef-wolkjes
    for (const e of this.effects) if (e.type === 'poof') this.poof(ctx, e, now);
    this.effects = this.effects.filter((e) => e.type !== 'poof' || now - e.t < 600);
    this.positionLabels(now);
  }

  drawBackdrop(ctx, now) {
    // subtiele sterrenhemel achter de kamer
    if (!this.stars) this.stars = Array.from({ length: 70 }, (_, i) => [hash(i, 1), hash(i, 2), hash(i, 3)]);
    for (const [x, y, s] of this.stars) {
      const tw = Math.sin(now / 600 + s * 20) > 0.7;
      ctx.fillStyle = tw ? 'rgba(255,255,255,0.8)' : 'rgba(180,170,255,0.25)';
      ctx.fillRect(Math.floor(x * this.canvas.width), Math.floor(y * this.canvas.height), 1, 1);
    }
  }

  diamond(ctx, x, y, color, outline) {
    const [ax, ay] = this.toScreen(x, y);
    const pts = [[ax, ay], [ax + 16, ay + 8], [ax, ay + 16], [ax - 16, ay + 8]];
    if (!outline) return poly(ctx, pts, color);
    ctx.fillStyle = color;
    for (let i = 0; i < 4; i++) line(ctx, ...pts[i], ...pts[(i + 1) % 4]);
  }
  shadow(ctx, a) {
    if (!a.screen) return;
    const [x, y] = a.screen;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x - 7, y - 2, 14, 4); ctx.fillRect(x - 9, y - 1, 18, 2);
  }
  sparkle(ctx, e, now) {
    const s = e.sprite;
    for (let i = 0; i < 4; i++) {
      const ph = (now / 800 + i * 0.29 + hash(e.f.x || e.f.t, e.f.y || 1)) % 1;
      if (ph > 0.6) continue;
      const k = Math.floor(now / 2100 + i * 3.1);
      const x = Math.round(e.dx + 3 + hash(k, i, 1) * (s.w - 6)), y = Math.round(e.dy + 2 + hash(k, i, 2) * (s.h * 0.7));
      const r = ph < 0.15 ? 1 : ph < 0.3 ? 2 : ph < 0.45 ? 3 : 1;
      ctx.fillStyle = '#fffbe0';
      ctx.fillRect(x, y - r, 1, r * 2 + 1); ctx.fillRect(x - r, y, r * 2 + 1, 1);
      ctx.fillStyle = '#ffcf4a'; ctx.fillRect(x, y, 1, 1);
    }
  }
  check(ctx, x, y) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#16121f'; ctx.fillRect(x - 5, y - 5, 11, 10);
    ctx.fillStyle = '#3fbf5a'; ctx.fillRect(x - 4, y - 4, 9, 8);
    ctx.fillStyle = '#fff';
    [[-2, 0], [-1, 1], [0, 2], [1, 1], [2, 0], [3, -1], [-3, -1]].forEach(([dx, dy]) => ctx.fillRect(x + dx, y + dy, 1, 1));
  }
  poof(ctx, e, now) {
    const t = (now - e.t) / 600;
    const [x, y] = this.toScreen(e.x + 0.5, e.y + 0.5, 10);
    ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - t)})`;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, r = 4 + t * 14;
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.6 - t * 8), 3, 3);
    }
  }
  drawDisco(ctx, now) {
    const cols = ['255,74,168', '47,180,255', '255,210,58', '106,255,106'];
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(hash(i, Math.floor(now / 400)) * this.room.w), y = Math.floor(hash(i, Math.floor(now / 400), 5) * this.room.h);
      this.diamond(ctx, x, y, `rgba(${cols[i % 4]},0.28)`);
    }
  }

  positionLabels(now) {
    const z = this.zoom;
    for (const [k, l] of this.labels) {
      if (l.door) {
        const d = l.door;
        const [sx, sy] = d.wall === 'L' ? this.toScreen(0, d.t + 0.5, DOOR_H + 9) : this.toScreen(d.t + 0.5, 0, DOOR_H + 9);
        l.el.style.transform = `translate(${sx * z}px, ${sy * z}px) translate(-50%,-50%)`;
        const access = this.opts.passive ? { ok: true } : canEnter(d.to, this.myTeam, this.phase);
        const cls = `door-label ${access.ok ? 'ok' : 'locked'} ${d.zone === 'ccv' || d.zone === 'ekc' ? `zone-${d.zone}` : ''}`;
        if (l.el.className !== cls) l.el.className = cls;
      }
    }
    for (const a of this.players.values()) {
      if (!a.labelEl || !a.screen) continue;
      const [sx, sy] = a.screen;
      a.labelEl.style.transform = `translate(${sx * z}px, ${(sy + 4) * z}px) translate(-50%, 0)`;
    }
  }
}

// ------------------------------------------------------------ diepte-sortering
function screenOverlap(a, b) {
  return a.dx < b.dx + b.sprite.w && b.dx < a.dx + a.sprite.w && a.dy < b.dy + b.sprite.h && b.dy < a.dy + a.sprite.h;
}
function inFront(a, b) {
  const E = 1e-6;
  const ax = a.x0 >= b.x1 - E, ay = a.y0 >= b.y1 - E, bx = b.x0 >= a.x1 - E, by = b.y0 >= a.y1 - E;
  if ((ax || ay) && !(bx || by)) return true;
  if ((bx || by) && !(ax || ay)) return false;
  return a.sum > b.sum;
}
function depthSort(items) {
  const n = items.length;
  items.sort((a, b) => a.sum - b.sum);
  const behind = Array.from({ length: n }, () => []);
  const indeg = new Array(n).fill(0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = items[i], b = items[j];
    if (!screenOverlap(a, b)) continue;
    if (inFront(a, b)) { behind[j].push(i); indeg[i]++; } else { behind[i].push(j); indeg[j]++; }
  }
  const out = [], ready = [];
  for (let i = 0; i < n; i++) if (!indeg[i]) ready.push(i);
  while (ready.length) {
    ready.sort((x, y) => items[y].sum - items[x].sum);
    const i = ready.pop();
    out.push(items[i]);
    for (const j of behind[i]) if (--indeg[j] === 0) ready.push(j);
  }
  if (out.length < n) for (let i = 0; i < n; i++) if (!out.includes(items[i])) out.push(items[i]);
  return out;
}
