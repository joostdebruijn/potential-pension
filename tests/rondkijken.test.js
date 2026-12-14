// Vrij rondkijken (fase 'explore'): alle deuren open, alle infokaarten leesbaar, geen teams of punten.
// De stand en de teams van een spel blijven bewaard voor als de regie de modus weer uitzet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io as ioc } from 'socket.io-client';
import INHOUD from '../content/inhoud.js';
import { ROOMS, ROOM, canEnter } from '../shared/world.js';
import { meta, footprint } from '../shared/catalog.js';
import { getGrid, findPath, free } from '../server/grid.js';

const PIN = 'test-pin-12345';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const once = (s, ev, ms = 5000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`geen ${ev}`)), ms); s.once(ev, (d) => { clearTimeout(t); res(d); }); });
async function until(s, ev, ok) { for (;;) { const d = await once(s, ev); if (ok(d)) return d; } }

const spawned = new Set();
test.after(() => { for (const p of spawned) if (p.exitCode === null) p.kill('SIGKILL'); });
function startServer(port, dataDir) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, NODE_ENV: '', AUTH_MODE: 'none', PUBLIC_URL: '', PORT: String(port), DATA_DIR: dataDir, HOST_PIN: PIN }, stdio: ['ignore', 'pipe', 'pipe'] });
    spawned.add(p); p.out = '';
    for (const st of [p.stdout, p.stderr]) st.on('data', (d) => { p.out += d; if (p.out.includes('is open!')) resolve(p); });
    p.on('exit', (code) => reject(new Error(`server stopte (${code}): ${p.out}`)));
  });
}
const stopServer = (p) => new Promise((r) => { if (p.exitCode !== null) return r(); p.on('exit', r); p.kill('SIGTERM'); });
async function connect(port) {
  const s = ioc(`http://localhost:${port}`, { transports: ['websocket'], reconnection: false, forceNew: true });
  s.seen = []; s.onAny((ev, d) => s.seen.push([ev, d]));
  await once(s, 'connect');
  return s;
}
async function checkin(port, name) {
  const s = await connect(port);
  const w = once(s, 'welcome'), r = once(s, 'room:enter');
  s.emit('checkin', { name });
  s.me = (await w).me; await r;
  return s;
}
async function host(port) {
  const s = await connect(port);
  const st = once(s, 'host:state');
  s.emit('host:auth', { pin: PIN }); await st;
  s.cmd = (cmd, extra) => s.emit('host:cmd', { cmd, ...extra });
  return s;
}
// Loop naar het meubel van een vindplaats en bekijk het
function standNear(roomId, f) {
  const g = getGrid(roomId, false), m = meta(f.type), r = ROOM[roomId], from = r.doors[0].front;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const fp = m.wall ? null : footprint(f);
    const near = m.wall
      ? (f.wall === 'R' ? y <= 1 && x >= Math.floor(f.t) && x < f.t + m.len : x <= 1 && y >= Math.floor(f.t) && y < f.t + m.len)
      : x >= f.x - 1 && x <= f.x + fp.w && y >= f.y - 1 && y <= f.y + fp.d;
    const i = y * g.w + x;
    if (near && free(g, x, y) && !g.door.has(i) && !g.seat.has(i) && (findPath(g, from.x, from.y, x, y))) return { x, y };
  }
  return null;
}
async function read(s, plek) {
  const [roomId, fid] = plek.split('/');
  const f = ROOM[roomId].furni.find((x) => x.id === fid);
  const entered = until(s, 'room:enter', (d) => d.room === roomId);
  s.emit('nav', { room: roomId });
  const me = (await entered).players.find((p) => p.id === s.me.id);
  const t = standNear(roomId, f);
  if (me.x !== t.x || me.y !== t.y) {
    const there = until(s, 'p:move', (m) => m.id === s.me.id && m.x === t.x && m.y === t.y);
    s.emit('move', t); await there;
  }
  const card = once(s, 'card');
  s.emit('inspect', { key: f.key });
  return card;
}
const withServer = (port, fn) => async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-explore-'));
  const ctx = { port, dataDir, srv: await startServer(port, dataDir) };
  try { await fn(ctx); assert.doesNotMatch(ctx.srv.out, /Onverwachte fout|Fout in socket-event/); } finally { await stopServer(ctx.srv); fs.rmSync(dataDir, { recursive: true, force: true }); }
};

test('elke kamer is open en elke infokaart is te bereiken, ook zonder team', () => {
  for (const r of ROOMS) for (const team of [null, 'CCV', 'EKC']) assert.equal(canEnter(r.id, team, 'explore').ok, true, r.id);
  for (const v of Object.values(INHOUD.vragen).flat()) {
    const [roomId, fid] = v.vindplaats.split('/');
    assert.ok(standNear(roomId, ROOM[roomId].furni.find((f) => f.id === fid)), v.vindplaats);
  }
});

test('teksten tijdens het rondkijken gaan niet over het spel', () => {
  for (const r of ROOMS) {
    const info = r.furni.filter((f) => f.info).map((f) => (f.infoVrij || f.info).tekst);
    for (const t of [r.descVrij || r.desc, ...info]) assert.doesNotMatch(t, /startsein|het spel|verwisseld|omgewisseld|verkeerde/i, `${r.id}: ${t}`);
  }
});

test('rondkijken: kaarten van beide vleugels lezen, zonder teams, antwoorden of punten', withServer(3921, async ({ port }) => {
  const h = await host(port);
  const a = await checkin(port, 'Anna'); // al ingecheckt voor het spel: heeft een team
  assert.ok(a.me.team);
  const w = once(a, 'welcome');
  h.cmd('explore');
  assert.equal((await w).me.team, null);
  const b = await checkin(port, 'Bezoeker');
  assert.equal(b.me.team, null);

  for (const t of ['CCV', 'EKC']) {
    const v = INHOUD.vragen[t][0];
    const card = await read(b, v.vindplaats);
    assert.equal(card.kind, 'explore'); assert.equal(card.over, t);
    assert.deepEqual(card.card, v.infokaart);
  }
  const again = await read(b, INHOUD.vragen.CCV[0].vindplaats);
  assert.equal(again.first, false);

  // spelacties doen niets, ook niet rechtstreeks via de socket of met een bewaard team
  a.seen = [];
  a.emit('answer', { qid: `${a.me.team}-1`, value: 'A' }); a.emit('share', { qid: 'CCV-1' });
  for (const c of ['start', 'pause', 'stop']) h.cmd(c);
  h.cmd('points', { team: 'CCV', delta: 50 }); h.cmd('team', { id: b.me.id, team: 'CCV' });
  await sleep(300);
  const st = await once(h, 'host:state');
  assert.equal(st.phase, 'explore');
  assert.equal(st.teams.CCV.score + st.teams.EKC.score + st.teams.CCV.found + st.teams.EKC.found, 0);
  assert.ok(st.players.every((p) => p.team === null));
  assert.equal(st.players.find((p) => p.name === 'Bezoeker').read, 2);
  assert.ok(!a.seen.some(([ev]) => ev === 'team' || ev === 'fx'));
  assert.ok(!JSON.stringify(b.seen).includes('"antwoord"'));

  // uitzetten: iedereen terug in de receptie, Anna houdt haar team en de bezoeker krijgt er een
  b.seen = [];
  const wa = once(a, 'welcome'), wb = once(b, 'welcome');
  h.cmd('exploreStop');
  assert.equal((await wa).me.team, a.me.team);
  const nb = await wb;
  assert.ok(nb.me.team && nb.me.team !== a.me.team); assert.equal(nb.state.phase, 'lobby');
  const st2 = await until(h, 'host:state', (s) => s.phase === 'lobby');
  assert.ok(st2.players.filter((p) => !p.bot).every((p) => p.room === 'lobby'));
  assert.ok(b.seen.some(([ev, d]) => ev === 'checkin:ok' && d.team === nb.me.team));

  // en daarna kan er gewoon gespeeld worden; tijdens het spel kan rondkijken niet aan
  h.cmd('start');
  await until(h, 'host:state', (s) => s.phase === 'running');
  h.cmd('explore'); await sleep(200);
  assert.equal((await once(h, 'host:state')).phase, 'running');
  for (const s of [h, a, b]) s.close();
}));

test('rondkijken na een spel bewaart de stand; een herstart laat de modus en de leesvoortgang staan', withServer(3922, async (ctx) => {
  const { port } = ctx;
  let h = await host(port);
  const p = await checkin(port, 'Piet');
  const { token } = p.me;
  h.cmd('start'); await until(h, 'host:state', (s) => s.phase === 'running');
  h.cmd('points', { team: 'CCV', delta: 70 }); h.cmd('stop');
  await until(h, 'host:state', (s) => s.phase === 'ended');
  h.cmd('explore'); await until(h, 'host:state', (s) => s.phase === 'explore');
  await read(p, INHOUD.vragen.EKC[0].vindplaats);
  h.close(); p.close();
  await stopServer(ctx.srv); ctx.srv = await startServer(port, ctx.dataDir);

  const q = await connect(port);
  const ex = once(q, 'explore');
  q.emit('hello', { token });
  assert.deepEqual((await ex).read.map((r) => r.qid), ['EKC-1']);
  h = await host(port);
  h.cmd('exploreStop');
  const st = await until(h, 'host:state', (s) => s.phase !== 'explore');
  assert.equal(st.phase, 'ended'); assert.equal(st.teams.CCV.score, 70);
  h.close(); q.close();
}));
