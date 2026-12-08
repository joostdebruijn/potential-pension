// Looproutes: welke tegels zijn vrij, en A*-padvinden (8 richtingen).
import { ROOMS, terrainAt } from '../shared/world.js';
import { meta, footprint, seatDirOf } from '../shared/catalog.js';

const grids = new Map(); // `${roomId}|${locked}` -> grid

export function getGrid(roomId, lobbyLocked) {
  const k = `${roomId}|${lobbyLocked ? 1 : 0}`;
  if (grids.has(k)) return grids.get(k);
  const room = ROOMS.find((r) => r.id === roomId);
  const g = {
    w: room.w, h: room.h,
    block: new Uint8Array(room.w * room.h),
    seat: new Map(), // idx -> dir
    door: new Map(), // idx -> door
  };
  for (const f of room.furni) {
    const m = meta(f.type);
    if (m.wall) continue;
    if (f.untilStart && !lobbyLocked) continue;
    const fp = footprint(f);
    for (let dx = 0; dx < fp.w; dx++) for (let dy = 0; dy < fp.d; dy++) {
      const x = f.x + dx, y = f.y + dy;
      if (x < 0 || y < 0 || x >= room.w || y >= room.h) continue;
      const i = y * room.w + x;
      if (m.seat) g.seat.set(i, seatDirOf(f));
      else if (!m.walk) g.block[i] = 1;
    }
  }
  if (room.floor?.style === 'terrain') {
    for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) if (terrainAt(room.floor, x, y) === 'water') g.block[y * room.w + x] = 1;
  }
  for (const d of room.doors) g.door.set(d.tile.y * room.w + d.tile.x, d);
  grids.set(k, g);
  return g;
}

export const inside = (g, x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h;
export const free = (g, x, y) => inside(g, x, y) && !g.block[y * g.w + x];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function findPath(g, sx, sy, tx, ty) {
  if (!free(g, tx, ty)) return null;
  if (sx === tx && sy === ty) return [];
  const W = g.w, N = g.w * g.h;
  const gScore = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const start = sy * W + sx, goal = ty * W + tx;
  gScore[start] = 0;
  const open = [[0, start]];
  const h = (i) => { const x = i % W, y = (i / W) | 0; const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, cur] = open.splice(bi, 1)[0];
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % W, cy = (cur / W) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (!free(g, nx, ny)) continue;
      const ni = ny * W + nx;
      // deuren alleen als eindbestemming
      if (g.door.has(ni) && ni !== goal) continue;
      // zitplekken niet als doorgang gebruiken
      if (g.seat.has(ni) && ni !== goal) continue;
      if (dx && dy && (!free(g, cx + dx, cy) || !free(g, cx, cy + dy))) continue;
      const ng = gScore[cur] + (dx && dy ? 1.414 : 1);
      if (ng < gScore[ni]) { gScore[ni] = ng; came[ni] = cur; open.push([ng + h(ni), ni]); }
    }
  }
  if (came[goal] === -1) return null;
  const path = [];
  for (let c = goal; c !== start; c = came[c]) path.push({ x: c % W, y: (c / W) | 0 });
  return path.reverse();
}

export function dirFromDelta(dx, dy) {
  if (dx > 0 && dy <= 0) return 1;
  if (dx > 0 && dy > 0) return 1;
  if (dx < 0 && dy > 0) return 2;
  if (dx === 0 && dy > 0) return 2;
  if (dx < 0 && dy <= 0) return 3;
  return 0; // dx===0, dy<0
}

export function randomFreeTile(g, avoid = []) {
  for (let i = 0; i < 200; i++) {
    const x = Math.floor(Math.random() * g.w), y = Math.floor(Math.random() * g.h);
    const idx = y * g.w + x;
    if (!free(g, x, y) || g.door.has(idx) || g.seat.has(idx)) continue;
    if (avoid.some((a) => a.x === x && a.y === y)) continue;
    return { x, y };
  }
  return null;
}

export function nearestFree(g, x, y) {
  for (let r = 0; r < 6; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      const nx = x + dx, ny = y + dy;
      if (free(g, nx, ny) && !g.door.has(ny * g.w + nx)) return { x: nx, y: ny };
    }
  }
  return { x, y };
}
