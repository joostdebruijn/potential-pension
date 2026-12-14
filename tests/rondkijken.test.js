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
// De regie krijgt updates gebundeld: wacht op een stand die na nu is gemaakt
const fresh = async (h) => { await once(h, 'host:state'); await sleep(300); return once(h, 'host:state'); };
const phase = (h, p) => until(h, 'host:state', (s) => s.phase === p);
const goed = (v) => (Array.isArray(v.antwoord) ? v.antwoord[0] : v.antwoord);
const other = (t) => (t === 'CCV' ? 'EKC' : 'CCV');
// Een bezoeker zoals die in state.json staat
const guest = (i, o = {}) => ({ id: `g${i}`, token: `tok-${i}`, name: `Gast${i}`, motto: '', look: {}, team: null, room: 'ccv_2', x: 5, y: 2, dir: 2, sit: false, stats: {}, read: { 'CCV-1': 1 }, walkIn: true, offlineAt: Date.now(), ...o });
const freshTeam = (score = 0) => ({ score, answered: {}, cooldown: {}, wrong: {}, found: {}, shared: {}, received: {} });
const state = (o) => ({ savedAt: Date.now(), phase: 'explore', exploreFrom: 'lobby', endsAt: 0, remainingMs: 900000, startedAt: 0, teams: { CCV: freshTeam(), EKC: freshTeam() }, feed: [], players: [], ...o });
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
const withServer = (port, fn, seed) => async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-explore-'));
  if (seed) fs.writeFileSync(path.join(dataDir, 'state.json'), JSON.stringify(seed()));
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

  // spelacties doen niets, ook niet rechtstreeks via de socket met het júiste antwoord en een bewaard team
  const t = a.me.team;
  const res = once(a, 'answer:result');
  a.seen = [];
  a.emit('answer', { qid: `${t}-1`, value: goed(INHOUD.vragen[t][0]) });
  assert.equal((await res).ok, false);
  for (const c of ['start', 'pause', 'resume', 'stop']) h.cmd(c);
  h.cmd('points', { team: 'CCV', delta: 50 }); h.cmd('team', { id: b.me.id, team: 'CCV' });
  const st = await fresh(h);
  assert.equal(st.phase, 'explore');
  for (const x of ['CCV', 'EKC']) { const { score, answered, found, shared } = st.teams[x]; assert.deepEqual({ score, answered, found, shared }, { score: 0, answered: 0, found: 0, shared: 0 }); }
  assert.ok(st.players.every((p) => p.team === null));
  assert.equal(st.players.find((p) => p.name === 'Bezoeker').read, 2);
  assert.ok(!a.seen.some(([ev]) => ev === 'team' || ev === 'fx'));
  // een bezoeker krijgt nergens vragen, opties of uitleg te zien
  const got = JSON.stringify(b.seen);
  for (const v of Object.values(INHOUD.vragen).flat()) for (const txt of [v.vraag, v.uitleg, ...(v.type === 'keuze' && v.opties.every((o) => o.length > 40) ? v.opties : [])]) {
    if (txt) assert.ok(!got.includes(JSON.stringify(txt).slice(1, -1)), txt);
  }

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

test('alleen de regie kan rondkijken aan- en uitzetten', withServer(3923, async ({ port }) => {
  const h = await host(port);
  const p = await checkin(port, 'Speler'), anon = await connect(port);
  for (const s of [p, anon]) s.emit('host:cmd', { cmd: 'explore' });
  assert.equal((await fresh(h)).phase, 'lobby');
  h.cmd('explore'); await phase(h, 'explore');
  for (const s of [p, anon]) for (const cmd of ['exploreStop', 'reset', 'resetAll']) s.emit('host:cmd', { cmd });
  const st = await fresh(h);
  assert.equal(st.phase, 'explore'); assert.ok(st.players.some((x) => x.name === 'Speler'));
  for (const s of [h, p, anon]) s.close();
}));

test('meubelteksten: neutraal tijdens het rondkijken, over het spel in de lobby', withServer(3924, async ({ port }) => {
  const h = await host(port), p = await checkin(port, 'Lezer');
  const balie = ROOM.lobby.furni.find((f) => f.id === 'balie');
  const look = async () => {
    const t = standNear('lobby', balie);
    const there = until(p, 'p:move', (m) => m.id === p.me.id && m.x === t.x && m.y === t.y);
    p.emit('move', t); await there;
    const card = once(p, 'card'); p.emit('inspect', { key: balie.key }); return (await card).tekst;
  };
  assert.equal(await look(), balie.info.tekst);
  h.cmd('explore'); await phase(h, 'explore');
  const card = once(p, 'card'); p.emit('inspect', { key: balie.key });
  assert.equal((await card).tekst, balie.infoVrij.tekst);
  h.close(); p.close();
}));

test('rondkijken kan niet aan tijdens aftellen, spelen of pauze; gevonden kaarten zijn daarna niet te delen', withServer(3925, async ({ port }) => {
  const h = await host(port), p = await checkin(port, 'Piet');
  const t = p.me.team, O = other(t);
  h.cmd('start'); await phase(h, 'countdown');
  h.cmd('explore'); assert.equal((await fresh(h)).phase, 'countdown');
  await phase(h, 'running');
  assert.equal((await read(p, INHOUD.vragen[O][0].vindplaats)).kind, 'clue');
  h.cmd('pause'); await phase(h, 'paused');
  h.cmd('explore'); assert.equal((await fresh(h)).phase, 'paused');
  h.cmd('stop'); await phase(h, 'ended');
  h.cmd('explore'); await phase(h, 'explore');
  p.emit('share', { qid: `${O}-1` });
  p.emit('chat', { text: 'psst', channel: 'team' });
  assert.equal((await once(p, 'chat')).channel, 'room');
  const st = await fresh(h);
  assert.equal(st.teams[t].score, 0); assert.equal(st.teams[t].shared, 0); assert.equal(st.teams[t].found, 1);
  h.close(); p.close();
}));

test('reset, alles wissen en uitchecken: rondkijken blijft aan', withServer(3926, async ({ port }) => {
  const h = await host(port), p = await checkin(port, 'Piet');
  h.cmd('points', { team: 'CCV', delta: 30 });
  h.cmd('explore'); await phase(h, 'explore');
  const b = await checkin(port, 'Bezoeker');
  await read(b, INHOUD.vragen.CCV[0].vindplaats);

  const ex = until(b, 'explore', (e) => e.read.length === 0), back = until(b, 'room:enter', (d) => d.room === 'lobby');
  h.cmd('reset'); await ex; await back;
  let st = await fresh(h);
  assert.equal(st.phase, 'explore'); assert.equal(st.teams.CCV.score, 0);
  assert.equal(st.players.find((x) => x.name === 'Bezoeker').read, 0);

  const kicked = once(b, 'kicked');
  h.cmd('kick', { id: b.me.id }); await kicked;
  assert.ok(!(await fresh(h)).players.some((x) => x.name === 'Bezoeker'));

  const out = once(p, 'kicked');
  h.cmd('resetAll'); await out;
  st = await fresh(h);
  assert.equal(st.phase, 'explore'); assert.deepEqual(st.players.filter((x) => !x.bot), []);
  const c = await checkin(port, 'Nieuw');
  assert.equal(c.me.team, null);
  h.cmd('exploreStop'); assert.equal((await until(h, 'host:state', (s) => s.phase !== 'explore')).phase, 'lobby');
  for (const s of [h, p, b, c]) s.close();
}));

test('kamers bezocht tijdens het rondkijken tellen niet mee voor het nieuws in het volgende spel', withServer(3927, async ({ port }) => {
  const h = await host(port), p = await checkin(port, 'Piet');
  const doel = INHOUD.vragen[other(p.me.team)][0].vindplaats.split('/')[0];
  const go = async () => { const e = until(p, 'room:enter', (d) => d.room === doel); p.emit('nav', { room: doel }); await e; };
  h.cmd('explore'); await phase(h, 'explore'); await go();
  h.cmd('exploreStop'); await phase(h, 'lobby');
  h.cmd('start'); await phase(h, 'running');
  const news = until(h, 'feed', (f) => f.text.includes('sluipt'));
  await go(); await news;
  h.close(); p.close();
}));

test('lang aan met veel vertrokken bezoekers: stoppen blijft snel en de lijst wordt opgeruimd', withServer(3928, async ({ port }) => {
  const h = await host(port), p = await checkin(port, 'Aanwezig');
  let st = await fresh(h);
  assert.equal(st.players.filter((x) => !x.bot).length, 2001);
  // spelers krijgen geen lijst van iedereen die ooit is geweest
  const pubState = await once(p, 'state');
  assert.ok(JSON.stringify(pubState).length < 2000, 'state voor spelers groeit mee met het aantal bezoekers');

  // iedereen naar de receptie: vertrokken bezoekers verschijnen niet als spook
  p.seen = [];
  const t0 = Date.now();
  h.cmd('summon'); await (await fetch(`http://localhost:${port}/healthz`)).json();
  h.cmd('exploreStop'); await phase(h, 'lobby');
  assert.ok(Date.now() - t0 < 2000, `duurde ${Date.now() - t0} ms`);
  assert.ok(!p.seen.some(([ev]) => ev === 'p:join'));
  st = await fresh(h);
  // 1000 zijn langer dan 10 minuten weg en verdwijnen; wie net weg is houdt zijn plek
  assert.equal(st.players.filter((x) => !x.bot).length, 1001);

  // wie net weg was krijgt bij terugkomst een team; wie opgeruimd is checkt opnieuw in
  const back = await connect(port), w = once(back, 'welcome');
  back.emit('hello', { token: 'tok-0' }); assert.ok((await w).me.team);
  const gone = await connect(port), w2 = once(gone, 'welcome');
  gone.emit('hello', { token: 'tok-1' }); assert.equal((await w2).needCheckin, true);
  for (const s of [h, p, back, gone]) s.close();
}, () => state({ players: Array.from({ length: 2000 }, (_, i) => guest(i, { offlineAt: Date.now() - (i % 2 ? 3600_000 : 0) })) })));

test('dagen uit en weer aan: modus, teams, stand en voortgang blijven; vertrokken bezoekers bezetten geen tegels', withServer(3929, async ({ port }) => {
  const h = await host(port);
  const q = await connect(port), w = once(q, 'welcome'), ex = once(q, 'explore');
  q.emit('hello', { token: 'tok-0' }); await w;
  assert.deepEqual((await ex).read.map((r) => r.qid), ['CCV-1']);
  // 60 vertrokken gasten staan op papier op elke tegel rond het startpunt (7,9); nieuwkomers krijgen toch elk een eigen plek
  const spots = new Set(), socks = [];
  for (let i = 0; i < 5; i++) { const s = await checkin(port, `Nieuw${i}`); socks.push(s); const me = (await fresh(h)).players.find((p) => p.id === s.me.id); spots.add(`${me.x},${me.y}`); }
  assert.equal(spots.size, 5);
  h.cmd('exploreStop');
  const st = await until(h, 'host:state', (s) => s.phase !== 'explore');
  assert.equal(st.phase, 'ended'); assert.equal(st.teams.CCV.score, 70);
  assert.equal(st.players.find((p) => p.name === 'Teamlid').team, 'CCV');
  for (const s of [h, q, ...socks]) s.close();
}, () => state({
  savedAt: Date.now() - 3 * 24 * 3600_000, exploreFrom: 'ended', teams: { CCV: freshTeam(70), EKC: freshTeam() },
  players: [...Array.from({ length: 60 }, (_, i) => guest(i, { room: 'lobby', x: 4 + (i % 7), y: 6 + (i % 6), offlineAt: undefined })), guest('t', { name: 'Teamlid', team: 'CCV', walkIn: false })],
})));
