// =====================================================================
//  POTENTIAL PENSION – game server (Node.js + Express + Socket.io)
// =====================================================================
import express from 'express';
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import helmet from 'helmet';
import { EnvHttpProxyAgent, setGlobalDispatcher } from 'undici';

import { config, validateConfig } from './config.js';
import { createAuth } from './auth/index.js';

import { ROOMS, ROOM, TEAMS, otherTeam, canEnter, furniInfo } from '../shared/world.js';
import { meta, footprint } from '../shared/catalog.js';
import { sanitizeLook, randomLook } from '../shared/looks.js';
import INHOUD from '../content/inhoud.js';
import { getGrid, findPath, dirFromDelta, free, randomFreeTile, nearestFree } from './grid.js';

validateConfig();
// Uitgaand verkeer (Entra ID) via een bedrijfsproxy als HTTPS_PROXY/HTTP_PROXY gezet is (NO_PROXY wordt gerespecteerd)
if (process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy) setGlobalDispatcher(new EnvHttpProxyAgent());

const ROOT = config.root;
const PORT = config.port;
const HOST_PIN = config.hostPin;
const PUBLIC_URL = config.publicUrl;
const STATE_FILE = path.join(config.dataDir, 'state.json');
const auth = createAuth(config);
const STEP_MS = 330;
const DURATION_MS = (INHOUD.speelduurMinuten || 15) * 60_000;
const PUNTEN = INHOUD.punten;
const MAX_PER_TEAM = INHOUD.maxPerTeam || 4;

// ------------------------------------------------------------ vragen inladen
const QUESTIONS = { CCV: [], EKC: [] };
const Q = Object.create(null); // qid -> vraag (zonder prototype: qid komt van de client)
const CLUE_AT = new Map();  // furniKey -> qid
for (const team of ['CCV', 'EKC']) {
  (INHOUD.vragen[team] || []).forEach((v, i) => {
    const q = { ...v, id: `${team}-${i + 1}`, nr: i + 1, team };
    QUESTIONS[team].push(q); Q[q.id] = q;
    if (v.vindplaats) {
      const [roomId, fid] = v.vindplaats.split('/');
      const room = ROOM[roomId];
      const furni = room && room.furni.find((f) => f.id === fid);
      if (!furni) console.warn(`⚠  Vindplaats "${v.vindplaats}" van ${q.id} bestaat niet in shared/world.js`);
      else CLUE_AT.set(furni.key, q.id);
    }
  });
}

// ------------------------------------------------------------ state
const freshTeam = () => ({ score: 0, answered: {}, cooldown: {}, wrong: {}, found: {}, shared: {}, received: {} });
const S = {
  phase: 'lobby',     // lobby | countdown | running | paused | ended | explore
  exploreFrom: 'lobby', // fase om naar terug te keren na 'explore' (vrij rondkijken): lobby | ended
  endsAt: 0, remainingMs: DURATION_MS, countdownEnds: 0, startedAt: 0, endedReason: '',
  teams: { CCV: freshTeam(), EKC: freshTeam() },
  players: new Map(), // id -> player
  feed: [],
};
const tokens = new Map(); // token -> id
let dirty = true;

function loadState() {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) {
    if (e.code !== 'ENOENT') console.warn(`⚠  Opgeslagen spelstatus onleesbaar, er wordt een nieuw spel gestart: ${e.message}`);
    return;
  }
  // Een oud spel niet oprakelen. Vrij rondkijken blijft wel aan tot de regie het uitzet, hoe lang de server ook uit stond.
  if (Date.now() - raw.savedAt > 6 * 3600_000 && raw.phase !== 'explore') return;
  Object.assign(S, { phase: raw.phase, endsAt: raw.endsAt, exploreFrom: raw.exploreFrom || 'lobby', remainingMs: raw.remainingMs, startedAt: raw.startedAt, teams: raw.teams, feed: raw.feed || [] });
  if (S.phase === 'countdown') S.phase = 'lobby';
  // Liep het spel? Dan pauzeren met de resterende tijd van het moment van opslaan:
  // de klok tikt niet door terwijl de server plat lag. De regie klikt op Hervatten.
  if (S.phase === 'running') {
    S.phase = 'paused';
    S.remainingMs = Math.max(0, raw.endsAt - raw.savedAt);
    S.feed.push({ ts: Date.now(), text: 'De server is herstart; het spel staat op pauze.', team: null, icon: '⏸', pub: true });
  }
  for (const p of raw.players || []) {
    Object.assign(p, { online: false, socketId: null, path: [], action: null, offlineAt: p.offlineAt || Date.now() });
    if (!ROOM[p.room]) p.room = 'lobby';
    S.players.set(p.id, p); tokens.set(p.token, p.id);
  }
  console.log(`↺  Spelstatus hersteld (${S.players.size} spelers, fase: ${S.phase})`);
}
// Atomair schrijven: eerst naar een tijdelijk bestand, dan hernoemen. Een crash
// halverwege laat zo altijd de vorige, complete versie van state.json staan.
// Synchroon: het bestand is een paar KB, en zo kunnen twee schrijfacties elkaar niet kruisen.
function saveState() {
  if (!dirty) return;
  dirty = false;
  try {
    const players = [...S.players.values()].filter((p) => !p.bot).map(({ socketId, path, nextStepAt, ...p }) => p);
    const tmp = `${STATE_FILE}.tmp`;
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify({ savedAt: Date.now(), phase: S.phase, exploreFrom: S.exploreFrom, endsAt: S.endsAt, remainingMs: S.remainingMs, startedAt: S.startedAt, teams: S.teams, feed: S.feed.slice(-80), players }));
    fs.renameSync(tmp, STATE_FILE);
  } catch (e) {
    dirty = true; // volgende ronde opnieuw proberen
    console.error('Opslaan mislukt:', e.message);
  }
}
loadState();

// ------------------------------------------------------------ server
const app = express();
const server = http.createServer(app);
const io = new Server(server, { allowRequest: auth.socketAllowRequest, maxHttpBufferSize: 64 * 1024 });
io.use(auth.socketMiddleware);

app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');
const wsOrigin = PUBLIC_URL ? PUBLIC_URL.replace(/^http/, 'ws') : null;
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'], fontSrc: ["'self'"], connectSrc: ["'self'", ...(wsOrigin ? [wsOrigin] : [])],
      mediaSrc: ["'self'"], objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"],
      ...(PUBLIC_URL.startsWith('https://') ? { upgradeInsecureRequests: [] } : {}),
    },
  },
  strictTransportSecurity: PUBLIC_URL.startsWith('https://') ? { maxAge: 15552000 } : false,
  crossOriginEmbedderPolicy: false,
}));
app.get('/healthz', (req, res) => res.set('Cache-Control', 'no-store').json({ ok: true, phase: S.phase, players: [...S.players.values()].filter((p) => !p.bot && p.online).length }));
auth.routes(app);
app.use(auth.guard);
app.use('/shared', express.static(path.join(ROOT, 'shared')));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

function lanUrls() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) {
    if (n.family === 'IPv4' && !n.internal) out.push(`http://${n.address}:${PORT}`);
  }
  return out;
}
app.get('/api/join', async (req, res) => {
  const url = PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  const qr = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#1b1230', light: '#ffffff' } });
  res.json({ url, lan: lanUrls(), qr });
});

// ------------------------------------------------------------ helpers
const now = () => Date.now();
const exploring = () => S.phase === 'explore';
// Bij vrij rondkijken bestaan er voor de buitenwereld geen teams; p.team blijft bewaard voor het spel erna
const teamOf = (p) => (exploring() ? null : p.team);
const lockedLobby = () => S.phase === 'lobby' || S.phase === 'countdown';
const grid = (roomId) => getGrid(roomId, lockedLobby());
const humans = () => [...S.players.values()].filter((p) => !p.bot);
const pub = (p) => ({ id: p.id, name: p.name, motto: p.motto, look: p.look, team: teamOf(p), x: p.x, y: p.y, dir: p.dir, sit: p.sit, action: p.action, bot: !!p.bot, kind: p.kind || 'human', online: p.online || p.bot });
const roomChan = (id) => `room:${id}`;
const teamChan = (t) => `team:${t}`;
const socketOf = (p) => (p.socketId ? io.sockets.sockets.get(p.socketId) : null);

function feed(text, opts = {}) {
  const item = { ts: now(), text, team: opts.team || null, icon: opts.icon || '•', pub: opts.pub !== false, explore: exploring() };
  S.feed.push(item); if (S.feed.length > 200) S.feed.shift();
  io.to('hosts').emit('feed', item);
  if (item.pub) io.emit('ticker', item);
  dirty = true;
}

function remaining() {
  if (S.phase === 'running') return Math.max(0, S.endsAt - now());
  return S.remainingMs;
}

function publicState() {
  const counts = {};
  for (const p of S.players.values()) if (p.online || p.bot) counts[p.room] = (counts[p.room] || 0) + 1;
  const prog = (t) => ({
    score: S.teams[t].score,
    answered: Object.keys(S.teams[t].answered).length,
    found: Object.keys(S.teams[t].found).length,
    shared: Object.keys(S.teams[t].shared).length,
    total: QUESTIONS[t].length,
    q: QUESTIONS[t].map((q) => (S.teams[t].answered[q.id] ? 1 : 0)),
  });
  return {
    phase: S.phase, serverNow: now(), remainingMs: remaining(), durationMs: DURATION_MS,
    countdownEnds: S.countdownEnds, endedReason: S.endedReason,
    teams: { CCV: prog('CCV'), EKC: prog('EKC') },
    counts,
  };
}
function broadcastState() { io.emit('state', publicState()); }

function teamState(t) {
  const T = S.teams[t], O = S.teams[otherTeam(t)];
  const ts = now();
  return {
    team: t,
    questions: QUESTIONS[t].map((q) => {
      const a = T.answered[q.id];
      const cd = T.cooldown[q.id] && T.cooldown[q.id] > ts ? T.cooldown[q.id] : 0;
      return {
        id: q.id, nr: q.nr, vraag: q.vraag, type: q.type, opties: q.opties || null,
        status: a ? 'goed' : cd ? 'cooldown' : 'open', cooldownUntil: cd,
        by: a ? a.by : null, uitleg: a ? q.uitleg || '' : '', given: a ? a.given : null,
        hasTip: !!T.received[q.id], wrong: T.wrong[q.id] || 0,
      };
    }),
    // gevonden infokaarten (horen bij vragen van het andere team)
    found: Object.entries(T.found).map(([qid, f]) => ({ qid, nr: Q[qid].nr, forTeam: Q[qid].team, by: f.by, at: f.at, shared: !!T.shared[qid], solved: !!O.answered[qid], card: Q[qid].infokaart })),
    // ontvangen via buizenpost (horen bij onze vragen)
    inbox: Object.entries(T.received).map(([qid, r]) => ({ qid, nr: Q[qid].nr, from: r.from, at: r.at, card: Q[qid].infokaart, solved: !!T.answered[qid] })).sort((a, b) => b.at - a.at),
    serverNow: ts,
  };
}
function pushTeam(t) { if (t && !exploring()) io.to(teamChan(t)).emit('team', teamState(t)); }
function pushTeams() { pushTeam('CCV'); pushTeam('EKC'); }

// Vrij rondkijken: welke infokaarten heeft deze bezoeker zelf al gelezen?
function exploreState(p) {
  return { read: Object.keys(p.read || {}).filter((qid) => Q[qid]).map((qid) => ({ qid, over: Q[qid].team, card: Q[qid].infokaart })) };
}

function hostState() {
  return {
    ...publicState(),
    exploreFrom: S.exploreFrom, cardTotal: CLUE_AT.size,
    players: [...S.players.values()].map((p) => ({ ...pub(p), room: p.room, stats: p.stats, read: Object.keys(p.read || {}).length })),
    detail: Object.fromEntries(['CCV', 'EKC'].map((t) => [t, QUESTIONS[t].map((q) => ({
      id: q.id, nr: q.nr, vraag: q.vraag, status: S.teams[t].answered[q.id] ? 'goed' : 'open',
      found: !!S.teams[otherTeam(t)].found[q.id], shared: !!S.teams[otherTeam(t)].shared[q.id], wrong: S.teams[t].wrong[q.id] || 0,
    }))])),
    rooms: ROOMS.map((r) => ({ id: r.id, name: r.name, cat: r.cat, zone: r.zone })),
  };
}
// Hoogstens een paar keer per seconde: hostState bevat alle spelers, en bij een volle
// rondgang (of iedereen tegelijk naar de receptie) verandert er van alles vlak na elkaar.
const HOST_PUSH_MS = 250;
let hostTimer = null, lastHostPush = 0;
function pushHosts() {
  if (hostTimer || !io.sockets.adapter.rooms.has('hosts')) return;
  hostTimer = setTimeout(() => {
    hostTimer = null; lastHostPush = now();
    io.to('hosts').emit('host:state', hostState());
  }, Math.max(0, lastHostPush + HOST_PUSH_MS - now()));
}

const changed = () => { dirty = true; broadcastState(); pushHosts(); };

// Wat de client mag weten: vindplaatsen (niet de antwoorden!) en puntentelling
function clientConfig() {
  return { clues: Object.fromEntries(CLUE_AT), punten: PUNTEN, durationMs: DURATION_MS, maxPerTeam: MAX_PER_TEAM, counts: { CCV: QUESTIONS.CCV.length, EKC: QUESTIONS.EKC.length } };
}

// Het kleinste team met plek, of null (gast) als beide teams vol zijn
function pickTeam() {
  const count = (t) => humans().filter((p) => p.team === t).length;
  const a = count('CCV'), b = count('EKC');
  if (a >= MAX_PER_TEAM && b >= MAX_PER_TEAM) return null;
  const team = a < b ? 'CCV' : b < a ? 'EKC' : Math.random() < 0.5 ? 'CCV' : 'EKC';
  return count(team) >= MAX_PER_TEAM ? otherTeam(team) : team;
}

// ------------------------------------------------------------ kamers wisselen
function spawnFor(roomId, doorId, who) {
  const room = ROOM[roomId];
  const g = grid(roomId);
  const taken = [...S.players.values()].filter((p) => p !== who && p.room === roomId && (p.online || p.bot)).map((p) => `${p.x},${p.y}`);
  const pick = (bx, by, radius) => {
    const opts = [];
    for (let r = 0; r <= radius && !opts.length; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      const x = bx + dx, y = by + dy, i = y * g.w + x;
      if (free(g, x, y) && !g.door.has(i) && !g.seat.has(i) && !taken.includes(`${x},${y}`)) opts.push({ x, y });
    }
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : nearestFree(g, bx, by);
  };
  const door = doorId && room.doors.find((d) => d.id === doorId);
  if (door) return { ...pick(door.front.x, door.front.y, 2), dir: door.wall === 'L' ? 1 : 2 };
  const base = room.spawn || room.doors[0]?.front || { x: 1, y: 1 };
  return { ...pick(base.x, base.y, 3), dir: 2 };
}

function enterRoom(p, roomId, doorId) {
  const old = p.room;
  const s = socketOf(p);
  // Wie er niet is, verhuist alleen op papier; de plek wordt bepaald bij terugkomst (bind)
  if (!s && !p.bot) { Object.assign(p, { room: roomId, path: [], sit: false, action: null }); dirty = true; return; }
  if (old && s) s.leave(roomChan(old));
  if (old) io.to(roomChan(old)).emit('p:leave', { id: p.id });
  const sp = spawnFor(roomId, doorId, p);
  Object.assign(p, { room: roomId, x: sp.x, y: sp.y, dir: sp.dir, path: [], sit: false, action: null });
  if (s) {
    s.join(roomChan(roomId));
    s.emit('room:enter', roomSnapshot(roomId));
  }
  io.to(roomChan(roomId)).except(p.socketId || '').emit('p:join', pub(p));
  if (!p.bot && S.phase === 'running') {
    p.visited = p.visited || {};
    const r = ROOM[roomId];
    if (!p.visited[roomId] && (r.zone === 'ccv' || r.zone === 'ekc')) {
      feed(`${p.name} sluipt ${r.name} binnen`, { team: p.team, icon: '🚪', pub: false });
    }
    p.visited[roomId] = 1;
  }
  dirty = true;
  pushHosts();
}

function allToLobby() {
  for (const p of humans()) if (p.room !== 'lobby') enterRoom(p, 'lobby');
  pushHosts();
}

// Bezoekers zonder team die al een tijd weg zijn opruimen: vrij rondkijken kan dagen aan staan
const GUEST_KEEP_MS = 24 * 3600_000, GUEST_KEEP_AFTER_MS = 10 * 60_000;
function pruneGuests(maxAge = GUEST_KEEP_MS) {
  const before = S.players.size;
  for (const p of humans()) {
    if (p.online || p.team || now() - (p.offlineAt || 0) < maxAge) continue;
    S.players.delete(p.id); tokens.delete(p.token);
  }
  if (S.players.size !== before) { dirty = true; pushHosts(); }
}

function roomSnapshot(roomId) {
  return {
    room: roomId,
    players: [...S.players.values()].filter((p) => p.room === roomId && (p.online || p.bot)).map(pub),
  };
}

// ------------------------------------------------------------ beweging
function walkTo(p, tx, ty) {
  if (S.phase === 'paused') return;
  const g = grid(p.room);
  // start vanaf de tegel waar je naartoe aan het stappen bent
  const path = findPath(g, p.x, p.y, tx, ty);
  if (!path) return;
  p.path = path;
  if (!p.nextStepAt || p.nextStepAt < now()) p.nextStepAt = now();
  if (p.action === 'dance') { p.action = null; io.to(roomChan(p.room)).emit('p:upd', { id: p.id, action: null }); }
}

function stepPlayers() {
  const t = now();
  for (const p of S.players.values()) {
    if (!p.path || !p.path.length || t < p.nextStepAt) continue;
    if (!p.online && !p.bot) { p.path = []; continue; }
    const next = p.path.shift();
    const g = grid(p.room);
    const idx = next.y * g.w + next.x;
    const door = g.door.get(idx);
    if (!free(g, next.x, next.y)) { p.path = []; continue; }
    if (door) {
      const ok = p.bot ? { ok: true } : canEnter(door.to, p.team, S.phase);
      if (!ok.ok) {
        p.path = [];
        p.dir = dirFromDelta(next.x - p.x, next.y - p.y);
        io.to(roomChan(p.room)).emit('p:move', { id: p.id, x: p.x, y: p.y, dir: p.dir, sit: false });
        const s = socketOf(p);
        if (s) s.emit('denied', { door: door.id, text: ok.reason });
        if (!p.bot && S.phase === 'running' && (door.zone === 'ccv' || door.zone === 'ekc') && !p.deniedOnce?.[door.zone]) {
          p.deniedOnce = { ...(p.deniedOnce || {}), [door.zone]: 1 };
          feed(`${p.name} probeerde de ${door.zone.toUpperCase()}-vleugel in. Piep! Toegang geweigerd.`, { team: p.team, icon: '🔒' });
        }
        continue;
      }
      p.dir = dirFromDelta(next.x - p.x, next.y - p.y);
      io.to(roomChan(p.room)).emit('p:move', { id: p.id, x: next.x, y: next.y, dir: p.dir, sit: false, door: true });
      const s = socketOf(p);
      if (s) s.emit('door', { to: door.to });
      const from = p.room;
      setTimeout(() => {
        // intussen uitgecheckt/gekickt, of al verplaatst (bv. einde spel → lobby)? Dan niet alsnog binnenlaten.
        if (S.players.get(p.id) !== p || p.room !== from) return;
        if (!p.bot && !canEnter(door.to, p.team, S.phase).ok) return;
        enterRoom(p, door.to, door.toDoor);
      }, 260);
      p.path = []; p.x = next.x; p.y = next.y;
      continue;
    }
    const diag = next.x !== p.x && next.y !== p.y;
    p.dir = dirFromDelta(next.x - p.x, next.y - p.y);
    p.x = next.x; p.y = next.y; p.sit = false;
    if (p.action === 'dance') p.action = null;
    const msg = { id: p.id, x: p.x, y: p.y, dir: p.dir, sit: false };
    if (!p.path.length && g.seat.has(idx)) { p.sit = true; p.dir = g.seat.get(idx); msg.sit = true; msg.dir = p.dir; }
    io.to(roomChan(p.room)).emit('p:move', msg);
    p.nextStepAt = t + (diag ? STEP_MS * 1.25 : STEP_MS);
    dirty = true;
  }
}

// ------------------------------------------------------------ spelfases
function startGame() {
  if (S.phase !== 'lobby') return;
  S.phase = 'countdown';
  S.countdownEnds = now() + 3600;
  feed('De directie geeft het startsein! 3… 2… 1…', { icon: '📣' });
  changed();
  io.emit('fx', { type: 'countdown', until: S.countdownEnds });
  setTimeout(() => {
    if (S.phase !== 'countdown') return;
    S.phase = 'running'; S.startedAt = now(); S.endsAt = now() + S.remainingMs;
    feed('Het Pension is open! Veel succes allemaal!', { icon: '🔑' });
    io.emit('fx', { type: 'go' });
    changed();
  }, 3600);
}
function pauseGame() {
  if (S.phase !== 'running') return;
  S.remainingMs = Math.max(0, S.endsAt - now()); S.phase = 'paused';
  for (const p of S.players.values()) p.path = [];
  feed('Het spel is gepauzeerd door de directie.', { icon: '⏸' });
  changed();
}
function resumeGame() {
  if (S.phase !== 'paused') return;
  S.phase = 'running'; S.endsAt = now() + S.remainingMs;
  feed('Het spel gaat weer verder!', { icon: '▶' });
  changed();
}
function endGame(reason) {
  if (S.phase === 'ended' || S.phase === 'lobby' || exploring()) return;
  S.remainingMs = remaining();
  S.phase = 'ended'; S.endedReason = reason;
  const a = S.teams.CCV.score, b = S.teams.EKC.score;
  const winner = a === b ? null : a > b ? 'CCV' : 'EKC';
  feed(winner ? `Einde spel! ${TEAMS[winner].name} wint met ${Math.max(a, b)} punten!` : `Einde spel! Gelijkspel met ${a} punten!`, { icon: '🏆' });
  io.emit('fx', { type: 'end', winner, scores: { CCV: a, EKC: b }, reason });
  // iedereen naar de lobby voor het afterparty-gevoel
  allToLobby();
  changed(); pushTeams();
}
// Vrij rondkijken: geen teams, vragen of punten; alle deuren open. De stand van een afgelopen spel blijft bewaard.
function startExplore() {
  if (S.phase !== 'lobby' && S.phase !== 'ended') return;
  S.exploreFrom = S.phase; S.phase = 'explore';
  resyncPlayers(); // eerst omschakelen: de client ruimt dan het oude spelnieuws op
  feed('Alle deuren staan open: kijk vrij rond!', { icon: '🚶' });
  changed();
}
function stopExplore() {
  if (!exploring()) return;
  S.phase = S.exploreFrom;
  pruneGuests(GUEST_KEEP_AFTER_MS); // vertrokken bezoekers horen niet op de gastenlijst van het spel
  allToLobby();
  resyncPlayers();
  feed('Het vrij rondkijken is afgelopen. Iedereen is terug in de receptie.', { icon: '🛎' });
  changed();
}
// Wie tijdens het rondkijken incheckte heeft nog geen team; dat volgt zodra er weer een spel is
function assignWalkIn(p) {
  if (!p.walkIn || exploring()) return;
  p.walkIn = false;
  if (p.team) return;
  p.team = pickTeam();
  const s = socketOf(p);
  if (!s) return;
  if (p.team) s.join(teamChan(p.team));
  s.emit('checkin:ok', { token: p.token, team: p.team }); // de client toont hierna de toegangspas
}
function sendWelcome(p, s) {
  const team = teamOf(p);
  s.emit('welcome', { me: { ...pub(p), token: p.token }, state: publicState(), team: team ? TEAMS[team] : null, config: clientConfig(), identity: s.data.identity || null });
  if (team) s.emit('team', teamState(team));
  if (exploring()) s.emit('explore', exploreState(p));
}
// Na het aan- of uitzetten van vrij rondkijken ziet iedereen andere teams, deuren en vensters
function resyncPlayers() {
  const online = humans().filter((p) => socketOf(p));
  for (const p of online) assignWalkIn(p);
  for (const p of online) sendWelcome(p, socketOf(p));
  for (const r of ROOMS) io.to(roomChan(r.id)).emit('room:enter', roomSnapshot(r.id));
}
function resetGame(all) {
  // Vrij rondkijken blijft aan: alleen 'Stop rondkijken' zet het uit. Daarna begint een schoon spel.
  const wasExploring = exploring();
  S.phase = wasExploring ? 'explore' : 'lobby'; S.exploreFrom = 'lobby'; S.endsAt = 0; S.remainingMs = DURATION_MS; S.endedReason = ''; S.startedAt = 0;
  S.teams = { CCV: freshTeam(), EKC: freshTeam() };
  S.feed = [];
  if (all) {
    for (const p of humans()) {
      const s = socketOf(p);
      if (s) { s.emit('kicked', { text: 'Het Pension is opnieuw opgestart. Check opnieuw in!' }); s.leave(roomChan(p.room)); s.leave(teamChan(p.team)); }
      io.to(roomChan(p.room)).emit('p:leave', { id: p.id });
      S.players.delete(p.id); tokens.delete(p.token);
    }
  } else {
    for (const p of humans()) { p.stats = { found: 0, shared: 0, correct: 0 }; p.visited = {}; p.deniedOnce = {}; p.read = {}; }
    allToLobby();
  }
  if (wasExploring) resyncPlayers();
  io.emit('fx', { type: 'reset' });
  changed(); pushTeams();
}

// ------------------------------------------------------------ inhoudelijke acties
function nearFurni(p, f) {
  const m = meta(f.type);
  if (m.wall) {
    const t0 = Math.floor(f.t) - 1, t1 = Math.ceil(f.t + m.len);
    if (f.wall === 'R') return p.y <= 2 && p.x >= t0 && p.x <= t1;
    return p.x <= 2 && p.y >= t0 && p.y <= t1;
  }
  const fp = footprint(f);
  const dx = p.x < f.x ? f.x - p.x : p.x > f.x + fp.w - 1 ? p.x - (f.x + fp.w - 1) : 0;
  const dy = p.y < f.y ? f.y - p.y : p.y > f.y + fp.d - 1 ? p.y - (f.y + fp.d - 1) : 0;
  return Math.max(dx, dy) <= 1;
}

function inspect(p, key) {
  const room = ROOM[p.room];
  const f = room.furni.find((x) => x.key === key);
  const s = socketOf(p);
  if (!f || !s) return;
  if (!nearFurni(p, f)) return s.emit('toast', { text: 'Loop eerst even naar het object toe.', icon: '👣' });
  const qid = CLUE_AT.get(key);
  if (qid && exploring()) {
    p.read = p.read || {};
    const first = !p.read[qid];
    if (first) { p.read[qid] = now(); dirty = true; s.emit('explore', exploreState(p)); pushHosts(); }
    return s.emit('card', { kind: 'explore', qid, over: Q[qid].team, first, card: Q[qid].infokaart });
  }
  if (qid) {
    if (!p.team) return s.emit('card', { kind: 'info', titel: 'Infokaart', tekst: 'Alleen spelers met een team kunnen infokaarten verzamelen.' });
    if (S.phase !== 'running' && S.phase !== 'ended') return s.emit('card', { kind: 'info', titel: 'Even geduld…', tekst: 'Het spel is gepauzeerd.' });
    const T = S.teams[p.team];
    const q = Q[qid];
    let first = false;
    if (!T.found[qid]) {
      T.found[qid] = { by: p.name, at: now() };
      p.stats.found++; first = true;
      feed(`${p.name} vond een infokaart voor ${TEAMS[q.team].name} (vraag ${q.nr})`, { team: p.team, icon: '🔎' });
      io.to(teamChan(p.team)).except(p.socketId).emit('toast', { text: `${p.name} vond een infokaart! (${q.team}-vraag ${q.nr})`, icon: '🔎', team: p.team });
      pushTeam(p.team); changed();
    }
    return s.emit('card', {
      kind: 'clue', qid, nr: q.nr, forTeam: q.team, first,
      card: q.infokaart, shared: !!T.shared[qid], by: T.found[qid].by,
      showNr: INHOUD.toonVraagnummerOpInfokaart !== false,
    });
  }
  const info = furniInfo(f, S.phase);
  if (info) return s.emit('card', { kind: 'info', ...info });
}

function share(p, qid) {
  const s = socketOf(p);
  if (!p.team || !Q[qid] || !s) return;
  const T = S.teams[p.team], O = otherTeam(p.team);
  if (!T.found[qid]) return s.emit('toast', { text: 'Die infokaart heeft jouw team nog niet gevonden.', icon: '❓' });
  if (S.phase !== 'running') return s.emit('toast', { text: 'Delen kan alleen tijdens het spel.', icon: '⏸' });
  if (T.shared[qid]) return s.emit('toast', { text: 'Deze infokaart is al verstuurd.', icon: '📮' });
  T.shared[qid] = { by: p.name, at: now() };
  S.teams[O].received[qid] = { from: p.name, at: now() };
  T.score += PUNTEN.delen; p.stats.shared++;
  feed(`${p.name} stuurde een infokaart naar ${TEAMS[O].name} via de Buizenpost (+${PUNTEN.delen})`, { team: p.team, icon: '📮' });
  io.to(teamChan(O)).emit('post', { qid, nr: Q[qid].nr, from: p.name, fromTeam: p.team });
  io.to(teamChan(p.team)).emit('toast', { text: `${p.name} deelde infokaart ${Q[qid].team}-${Q[qid].nr}: +${PUNTEN.delen} punten!`, icon: '📮', team: p.team, points: PUNTEN.delen });
  pushTeams(); changed();
}

const norm = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
function lev(a, b) {
  const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
function isCorrect(q, value) {
  if (q.type === 'open') {
    const v = norm(value); if (!v) return false;
    return (Array.isArray(q.antwoord) ? q.antwoord : [q.antwoord]).some((a) => { const n = norm(a); return n === v || (n.length >= 6 && lev(n, v) <= 1); });
  }
  return String(value).toUpperCase() === String(q.antwoord).toUpperCase();
}

function answer(p, qid, value) {
  const s = socketOf(p);
  const q = Q[qid];
  if (!s || !q || !p.team || q.team !== p.team) return;
  if (S.phase !== 'running') return s.emit('answer:result', { qid, ok: false, text: 'Antwoorden kan alleen terwijl de tijd loopt.' });
  const T = S.teams[p.team];
  if (T.answered[qid]) return s.emit('answer:result', { qid, ok: true, already: true });
  if (T.cooldown[qid] && T.cooldown[qid] > now()) return s.emit('answer:result', { qid, ok: false, cooldown: true, text: 'Even afkoelen… deze vraag is tijdelijk geblokkeerd.' });
  if (isCorrect(q, value)) {
    const metKaart = !!T.received[qid];
    const pts = metKaart ? PUNTEN.goed : (PUNTEN.goedZonderKaart ?? PUNTEN.goed);
    T.answered[qid] = { by: p.name, at: now(), given: q.type === 'open' ? String(value).slice(0, 60) : String(value).toUpperCase(), points: pts };
    T.score += pts; p.stats.correct++;
    let extra = '';
    const O = otherTeam(p.team);
    if (S.teams[O].shared[qid]) { S.teams[O].score += PUNTEN.assist; extra = ` · assist +${PUNTEN.assist} voor ${TEAMS[O].name}`; io.to(teamChan(O)).emit('toast', { text: `Jullie tip hielp ${TEAMS[p.team].name} bij vraag ${q.nr}: assist +${PUNTEN.assist}!`, icon: '🤝', team: O, points: PUNTEN.assist }); }
    feed(`${TEAMS[p.team].name} beantwoordt vraag ${q.nr} goed! (+${pts}${metKaart ? '' : ', zonder infokaart'})${extra}`, { team: p.team, icon: '✅' });
    io.to(teamChan(p.team)).emit('answer:result', { qid, ok: true, by: p.name, points: pts, metKaart, uitleg: q.uitleg || '' });
    pushTeams(); changed();
    const done = (t) => Object.keys(S.teams[t].answered).length >= QUESTIONS[t].length;
    if (done('CCV') && done('EKC')) setTimeout(() => endGame('alles'), 2500);
  } else {
    T.score = Math.max(0, T.score + PUNTEN.fout);
    T.wrong[qid] = (T.wrong[qid] || 0) + 1;
    T.cooldown[qid] = now() + PUNTEN.foutPauzeSeconden * 1000;
    feed(`${TEAMS[p.team].name} gokt mis bij vraag ${q.nr} (${PUNTEN.fout})`, { team: p.team, icon: '❌', pub: false });
    io.to(teamChan(p.team)).emit('answer:result', { qid, ok: false, by: p.name, points: PUNTEN.fout, cooldownUntil: T.cooldown[qid] });
    pushTeams(); changed();
    setTimeout(() => pushTeam(p.team), PUNTEN.foutPauzeSeconden * 1000 + 50);
  }
}

// ------------------------------------------------------------ chat
const EMOTES = { __proto__: null, 'o/': 'wave', '\\o': 'wave', '/zwaai': 'wave', '/wave': 'wave', '/dans': 'dance', '/dance': 'dance', '/zit': 'sit', '/sit': 'sit', '/sta': 'stand' };
function doAction(p, type) {
  if (type === 'wave') { p.action = 'wave'; setTimeout(() => { if (p.action === 'wave') { p.action = null; io.to(roomChan(p.room)).emit('p:upd', { id: p.id, action: null }); } }, 2600); }
  else if (type === 'dance') p.action = p.action === 'dance' ? null : 'dance';
  else if (type === 'sit') { if (!p.path.length) p.sit = true; }
  else if (type === 'stand') p.sit = false;
  else return;
  io.to(roomChan(p.room)).emit('p:upd', { id: p.id, action: p.action, sit: p.sit, dir: p.dir });
}
function chat(p, text, channel) {
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!text) return;
  if (p.lastChat && now() - p.lastChat < 450) return;
  p.lastChat = now();
  const cmd = EMOTES[text.toLowerCase()];
  if (cmd) { doAction(p, cmd); if (cmd !== 'wave') return; }
  const team = teamOf(p);
  const msg = { id: p.id, name: p.name, team, look: p.look, text, channel, room: p.room, ts: now() };
  if (channel === 'team' && team) { io.to(teamChan(team)).emit('chat', msg); io.to('hosts').emit('chat', msg); }
  else { msg.channel = 'room'; io.to(roomChan(p.room)).emit('chat', msg); io.to('hosts').emit('chat', { ...msg, hostOnly: true }); }
  if (!cmd && /\bo\/$/.test(text)) doAction(p, 'wave');
}

// ------------------------------------------------------------ bots
const BOT_LINES = {
  receptionist: [
    'Welkom in het Potential Pension! Klik op de vloer om te lopen.',
    'Typ o/ om te zwaaien of /dans om een dansje te doen!',
    'De deuren gaan open zodra Joost & Ashley het startsein geven.',
    'Psst… door een computerstoring bij ICT zijn de toegangspassen verwisseld. Oeps!',
    'Tip: meubels die glinsteren bevatten informatie. Klik erop!',
    'Deel infokaarten via de Buizenpost voor extra punten.',
    'Heb je de Navigator al gezien? Linksonder in de balk!',
    'Hier kun je je kleding nog aanpassen. Ga voor die retro look!',
  ],
  fred: ['Niet rennen in de gang!', 'Wie heeft er weer koffie gemorst bij HR?', 'Ik heb hier ook nog ergens een sleutelbos…', 'Mooi weer vandaag, hè?', 'Zeg, wist jij dat EKC en CCV elkaars pasjes hebben?', 'Ik ben al 25 jaar conciërge hier. Wat ik allemaal niet gezien heb…'],
  kat: ['Miauw.', '*spint*', 'Mrrrauw?', '*rekt zich uit*', 'Miauw! 🐟'],
};
// Vrij rondkijken: niets over teams, passen of punten
const BOT_LINES_VRIJ = {
  receptionist: [
    'Welkom in het Potential Pension! Klik op de vloer om te lopen.',
    'Alle deuren staan open. Kijk gerust overal rond!',
    'Tip: meubels die glinsteren bevatten informatie. Klik erop!',
    'Typ o/ om te zwaaien of /dans om een dansje te doen!',
    'CCV vind je via de gang Divisies, EKC via de gang Stafonderdelen.',
    'De Navigator brengt je snel naar elke kamer. Linksonder in de balk!',
  ],
  fred: ['Niet rennen in de gang!', 'Wie heeft er weer koffie gemorst bij HR?', 'Ik heb hier ook nog ergens een sleutelbos…', 'Mooi weer vandaag, hè?', 'Alles staat open vandaag. Loop gerust binnen!', 'Ik ben al 25 jaar conciërge hier. Wat ik allemaal niet gezien heb…'],
  kat: BOT_LINES.kat,
};
function makeBot(id, name, motto, room, x, y, dir, kind, look, role) {
  const p = { id, token: id, name, motto, look, team: null, room, x, y, dir, path: [], sit: false, action: null, bot: true, kind, role, online: true, stats: {} };
  S.players.set(id, p);
  return p;
}
const bots = [
  makeBot('bot-errol', 'Receptionist Errol', 'Altijd tot uw dienst!', 'lobby', 5, 2, 2, 'human', { skin: 1, hair: 0, hairColor: 2, shirt: 0, shirtStyle: 3, pants: 1, shoes: 0, acc: 4 }, 'receptionist'),
  makeBot('bot-kat', 'Pixel de Pensionkat', 'Ik woon hier gewoon.', 'lobby', 9, 8, 2, 'cat', { skin: 0, hairColor: 2 }, 'kat'),
  makeBot('bot-fred', 'Conciërge Fred', 'Sleutels? Vraag het I&FZ.', 'gang_divisies', 8, 2, 2, 'human', { skin: 2, hair: 6, hairColor: 4, shirt: 4, shirtStyle: 0, pants: 0, shoes: 3, acc: 0 }, 'fred'),
];
function botTick() {
  for (const b of bots) {
    const g = grid(b.room);
    if (b.role === 'kat' && !b.path.length && Math.random() < 0.25) {
      const t = randomFreeTile(g); if (t) walkTo(b, t.x, t.y);
      if (Math.random() < 0.1) setTimeout(() => doAction(b, 'sit'), 4000);
    }
    if (b.role === 'fred' && !b.path.length && Math.random() < 0.2) {
      if (Math.random() < 0.08) enterRoom(b, b.room === 'gang_divisies' ? 'gang_staf' : 'gang_divisies');
      else { const t = randomFreeTile(g); if (t) walkTo(b, t.x, t.y); }
    }
    if (Math.random() < (b.role === 'receptionist' ? 0.07 : 0.035)) {
      const anyone = humans().some((p) => p.online && p.room === b.room);
      if (anyone) {
        const lines = (exploring() ? BOT_LINES_VRIJ : BOT_LINES)[b.role];
        const text = lines[Math.floor(Math.random() * lines.length)];
        io.to(roomChan(b.room)).emit('chat', { id: b.id, name: b.name, look: b.look, text, channel: 'room', room: b.room, ts: now(), bot: true });
        if (b.role === 'receptionist' && Math.random() < 0.3) doAction(b, 'wave');
      }
    }
  }
}

const safeEq = (a, b) => { const A = crypto.createHash('sha256').update(a).digest(), B = crypto.createHash('sha256').update(b).digest(); return crypto.timingSafeEqual(A, B); };

// Regie-PIN (AUTH_MODE=none) tegen raden: max. 10 foute pogingen per minuut, over alle
// verbindingen samen (achter een proxy is het client-IP niet betrouwbaar). Wie al regie is, merkt er niets van.
const PIN_MAX_FAILS = 10, PIN_WINDOW_MS = 60_000;
let pinFails = [];
const pinThrottled = () => { const t = now(); pinFails = pinFails.filter((x) => t - x < PIN_WINDOW_MS); return pinFails.length >= PIN_MAX_FAILS; };
const pinFailed = () => { pinFails.push(now()); if (pinFails.length === PIN_MAX_FAILS) console.warn('⚠  Te veel foute regie-PIN-pogingen; PIN-invoer 1 minuut geblokkeerd.'); };

// ------------------------------------------------------------ sockets
io.on('connection', (socket) => {
  let me = null;

  const user = socket.data.user || null; // gezet door de auth-middleware (AUTH_MODE=oidc)
  const identity = user ? { name: user.name, fullName: user.fullName, email: user.email, host: user.host } : null;
  socket.data.identity = identity;
  const playerOfUser = () => user && [...S.players.values()].find((p) => p.userId === user.id);

  // Alle handlers via deze wrapper: Socket.io vangt fouten in handlers niet af, dus één
  // `emit('hello', null)` of een bug zou anders het hele proces (en het spel) laten crashen.
  const on = (ev, fn) => socket.on(ev, (arg) => {
    try { fn(arg !== null && typeof arg === 'object' && !Array.isArray(arg) ? arg : {}); } catch (e) { console.error(`✖  Fout in socket-event "${ev}":`, e); }
  });

  on('hello', ({ token } = {}) => {
    let p;
    if (user) p = playerOfUser();             // met Entra: je identiteit bepaalt je speler
    else { const id = token && tokens.get(token); p = id && S.players.get(id); }
    if (!p) return socket.emit('welcome', { needCheckin: true, state: publicState(), config: clientConfig(), identity });
    bind(p);
  });

  function bind(p) {
    const prev = socketOf(p);
    if (prev && prev.id !== socket.id) { prev.emit('kicked', { text: 'Je bent in een ander venster ingecheckt.' }); prev.disconnect(true); }
    me = p; p.socketId = socket.id; p.online = true; p.offlineAt = 0;
    socket.join('players');
    assignWalkIn(p);
    if (p.team) socket.join(teamChan(p.team));
    sendWelcome(p, socket);
    if (!canEnter(p.room, p.team, S.phase).ok) p.room = 'lobby';
    const room = p.room; p.room = null;
    enterRoom(p, room);
    changed();
  }

  on('checkin', ({ name, motto, look } = {}) => {
    if (me) return;
    if (user) {
      const existing = playerOfUser();
      if (existing) { if (look) existing.look = sanitizeLook(look); return bind(existing); }
      name = user.name; // naam komt uit Entra ID, niet uit het formulier
    }
    name = String(name || '').replace(/[<>]/g, '').trim().slice(0, 18);
    if (name.length < 2) return socket.emit('checkin:error', { text: 'Vul een naam in van minstens 2 tekens.' });
    const taken = humans().some((p) => p.name.toLowerCase() === name.toLowerCase());
    if (taken && user) { const last = user.fullName.split(/\s+/).slice(-1)[0]; name = `${name} ${last && last !== name ? last[0].toUpperCase() + '.' : ''}`.trim(); }
    if (humans().some((p) => p.name.toLowerCase() === name.toLowerCase())) name = `${name.slice(0, 15)}${Math.floor(Math.random() * 90 + 10)}`;
    const team = exploring() ? null : pickTeam();
    const p = {
      id: crypto.randomUUID().slice(0, 8), token: crypto.randomUUID(), name, motto: String(motto || '').slice(0, 40),
      look: sanitizeLook(look || randomLook()), team, room: null, x: 0, y: 0, dir: 2, path: [], sit: false, action: null,
      online: true, stats: { found: 0, shared: 0, correct: 0 }, joinedAt: now(), userId: user ? user.id : null, walkIn: exploring(),
    };
    S.players.set(p.id, p); tokens.set(p.token, p.id);
    feed(team ? `${name} checkt in en komt bij ${TEAMS[team].name}` : `${name} checkt in als gast`, { team, icon: '🛎' });
    socket.emit('checkin:ok', { token: p.token, team });
    // gegevens pas binden na de team-onthulling bij de client
    p.room = 'lobby';
    bind(p);
  });

  on('move', ({ x, y } = {}) => { if (me && Number.isInteger(x) && Number.isInteger(y)) walkTo(me, x, y); });
  on('chat', ({ text, channel } = {}) => { if (me) chat(me, text, channel); });
  on('action', ({ type } = {}) => { if (me) doAction(me, type); });
  on('look', ({ look, motto } = {}) => {
    if (!me) return;
    me.look = sanitizeLook(look);
    if (typeof motto === 'string') me.motto = motto.slice(0, 40);
    io.to(roomChan(me.room)).emit('p:upd', { id: me.id, look: me.look, motto: me.motto });
    dirty = true; pushHosts();
  });
  on('nav', ({ room } = {}) => {
    if (!me || !ROOM[room] || room === me.room) return;
    if (S.phase === 'paused') return socket.emit('toast', { text: 'Het spel is gepauzeerd.', icon: '⏸' });
    const ok = canEnter(room, me.team, S.phase);
    if (!ok.ok) return socket.emit('denied', { text: ok.reason });
    socket.emit('door', { to: room });
    const p = me;
    setTimeout(() => {
      // intussen uitgecheckt, gekickt of de fase/het team veranderd? Dan niet meer verplaatsen.
      if (me !== p || S.players.get(p.id) !== p || S.phase === 'paused' || !canEnter(room, p.team, S.phase).ok) return;
      enterRoom(p, room);
    }, 200);
  });
  on('inspect', ({ key } = {}) => { if (me) inspect(me, key); });
  on('share', ({ qid } = {}) => { if (me) share(me, qid); });
  on('answer', ({ qid, value } = {}) => { if (me) answer(me, qid, value); });
  on('checkout', () => {
    if (!me) return;
    io.to(roomChan(me.room)).emit('p:leave', { id: me.id });
    feed(`${me.name} checkt uit`, { icon: '👋', pub: false });
    S.players.delete(me.id); tokens.delete(me.token); me = null; changed();
  });

  // ---------------- regie
  on('host:auth', ({ pin } = {}) => {
    if (auth.enabled) { if (!user?.host) return socket.emit('host:denied', { reason: 'role' }); }
    else {
      if (pinThrottled()) return socket.emit('host:denied', { reason: 'throttled' });
      if (typeof pin !== 'string' || !safeEq(pin, HOST_PIN)) { pinFailed(); return socket.emit('host:denied'); }
    }
    socket.data.host = true; socket.join('hosts');
    socket.emit('host:ok', { feed: S.feed.slice(-60) });
    socket.emit('host:state', hostState());
  });
  on('host:watch', ({ room } = {}) => {
    if (!socket.data.host || !ROOM[room]) return;
    if (socket.data.watch) socket.leave(roomChan(socket.data.watch));
    socket.data.watch = room; socket.join(roomChan(room));
    socket.emit('room:enter', roomSnapshot(room));
  });
  on('host:cmd', (c = {}) => {
    if (!socket.data.host) return;
    if (exploring() && ['time', 'points', 'team'].includes(c.cmd)) return; // er is geen spel
    switch (c.cmd) {
      case 'explore': startExplore(); break;
      case 'exploreStop': stopExplore(); break;
      case 'start': startGame(); break;
      case 'pause': pauseGame(); break;
      case 'resume': resumeGame(); break;
      case 'stop': endGame('directie'); break;
      case 'reset': resetGame(false); break;
      case 'resetAll': resetGame(true); break;
      case 'time': {
        const d = Math.round(Number(c.sec) || 0) * 1000;
        if (S.phase === 'running') S.endsAt = Math.max(now() + 1000, S.endsAt + d);
        else S.remainingMs = Math.max(1000, S.remainingMs + d);
        changed(); break;
      }
      case 'points': {
        if (c.team !== 'CCV' && c.team !== 'EKC') break;
        const d = Math.round(Number(c.delta) || 0);
        S.teams[c.team].score = Math.max(0, S.teams[c.team].score + d);
        feed(`De directie geeft ${TEAMS[c.team].name} ${d > 0 ? '+' : ''}${d} punten${c.reason ? ` (${String(c.reason).slice(0, 40)})` : ''}`, { team: c.team, icon: '⭐' });
        pushTeam(c.team); changed(); break;
      }
      case 'alert': {
        const text = String(c.text || '').slice(0, 300);
        if (text) io.emit('alert', { text, from: 'De Pension-directie' });
        break;
      }
      case 'team': {
        const p = S.players.get(c.id);
        if (!p || p.bot) break;
        const s = socketOf(p);
        if (s && p.team) s.leave(teamChan(p.team));
        p.team = c.team === 'CCV' || c.team === 'EKC' ? c.team : null;
        if (s) { if (p.team) s.join(teamChan(p.team)); s.emit('teamchange', { team: p.team ? TEAMS[p.team] : null }); if (p.team) s.emit('team', teamState(p.team)); }
        feed(`${p.name} is verplaatst naar ${p.team ? TEAMS[p.team].name : 'de gasten'}`, { team: p.team, icon: '🔁', pub: false });
        if (!canEnter(p.room, p.team, S.phase).ok) enterRoom(p, 'lobby');
        io.to(roomChan(p.room)).emit('p:upd', { id: p.id, team: p.team });
        changed(); break;
      }
      case 'kick': {
        const p = S.players.get(c.id);
        if (!p || p.bot) break;
        const s = socketOf(p);
        if (s) s.emit('kicked', { text: 'Je bent uitgecheckt door de directie.' });
        io.to(roomChan(p.room)).emit('p:leave', { id: p.id });
        S.players.delete(p.id); tokens.delete(p.token); changed(); break;
      }
      case 'summon': { // iedereen naar de lobby
        allToLobby();
        break;
      }
    }
  });

  on('disconnect', () => {
    if (me && me.socketId === socket.id) {
      me.online = false; me.socketId = null; me.path = []; me.offlineAt = now();
      io.to(roomChan(me.room)).emit('p:leave', { id: me.id });
      changed();
    }
  });
});

// ------------------------------------------------------------ loops
setInterval(stepPlayers, 40);
setInterval(() => {
  if (S.phase === 'running' && now() >= S.endsAt) endGame('tijd');
  broadcastState(); pushHosts();
}, 1000);
setInterval(botTick, 1000);
setInterval(saveState, 3000);
setInterval(pruneGuests, 60_000);

// Kan de server niet luisteren (bv. poort bezet)? Dan echt stoppen, ook met het vangnet onderaan.
server.on('error', (e) => { console.error(`✖  Server kan niet starten: ${e.message}`); process.exit(1); });
server.listen(PORT, () => {
  const urls = lanUrls();
  console.log('\n  ╔══════════════════════════════════════════════╗');
  console.log('  ║        🏨  POTENTIAL PENSION is open!         ║');
  console.log('  ╚══════════════════════════════════════════════╝\n');
  console.log(`  Spelers:   http://localhost:${PORT}`);
  for (const u of urls) console.log(`             ${u}`);
  if (auth.enabled) {
    console.log(`  Regie:     ${PUBLIC_URL}/regie   (Entra-rol: ${config.auth.hostRoles.join(', ') || '-'}${config.auth.hostUsers.length ? `; gebruikers: ${config.auth.hostUsers.join(', ')}` : ''})`);
    console.log(`  Login:     Entra ID · tenant ${config.auth.tenantId || config.auth.authority} · redirect-URI ${PUBLIC_URL}/auth/callback\n`);
    auth.oidc.discovery().then(() => console.log('  ✔ OIDC discovery geladen')).catch((e) => console.warn(`  ⚠ OIDC discovery nog niet bereikbaar: ${e.message}`));
  } else console.log(`  Regie:     http://localhost:${PORT}/regie   (PIN: ${HOST_PIN === 'pension' ? 'pension – verander via HOST_PIN!' : 'ingesteld via HOST_PIN'})\n`);
  console.log(`  Vragen geladen: CCV ${QUESTIONS.CCV.length} · EKC ${QUESTIONS.EKC.length} · infokaarten geplaatst: ${CLUE_AT.size}\n`);
});

// Netjes afsluiten (docker stop): spelstatus bewaren
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  dirty = true; saveState();
  io.close(); server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
});

// Laatste vangnet: een onverwachte fout in een timer of callback logt, maar legt het spel
// niet plat. Voor één evenement is doorspelen belangrijker dan een schone herstart.
process.on('uncaughtException', (e) => console.error('✖  Onverwachte fout (server draait door):', e));
process.on('unhandledRejection', (e) => console.error('✖  Onafgehandelde promise (server draait door):', e));
