// Robuustheid: de echte server (AUTH_MODE=none) mag niet omvallen door rare berichten,
// moet de regie-PIN afschermen, en moet een lopend spel na een herstart gepauzeerd terugzetten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io as ioc } from 'socket.io-client';

const PIN = 'test-pin-12345';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const once = (s, ev, ms = 3000) => new Promise((res, rej) => { s.once(ev, res); setTimeout(() => rej(new Error(`geen ${ev}`)), ms); });

const spawned = new Set();
function startServer({ port, dataDir, env = {} }) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['server/index.js'], {
      env: { ...process.env, HTTPS_PROXY: '', HTTP_PROXY: '', https_proxy: '', http_proxy: '', NODE_ENV: '', AUTH_MODE: 'none', PUBLIC_URL: '', PORT: String(port), DATA_DIR: dataDir, HOST_PIN: PIN, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    spawned.add(p);
    p.out = '';
    p.stdout.on('data', (d) => { p.out += d; if (p.out.includes('POTENTIAL PENSION is open')) resolve(p); });
    p.stderr.on('data', (d) => { p.out += d; });
    p.exited = new Promise((r) => p.on('exit', (code) => { p.exitCode_ = code; r(code); }));
    p.exited.then((code) => reject(new Error(`server stopte (${code}): ${p.out}`)));
    setTimeout(() => reject(new Error('timeout: ' + p.out)), 8000);
  });
}
async function stopServer(p) { if (p && p.exitCode_ === undefined) { p.kill('SIGTERM'); await p.exited; } }

const client = (port) => ioc(`http://localhost:${port}`, { transports: ['websocket'], reconnection: false, forceNew: true });
async function checkin(port, name) {
  const s = client(port);
  await once(s, 'connect');
  const ok = once(s, 'checkin:ok'), entered = once(s, 'room:enter'); // komen direct na elkaar
  s.emit('checkin', { name });
  await ok; await entered;
  return s;
}
async function host(port) {
  const s = client(port);
  await once(s, 'connect');
  s.emit('host:auth', { pin: PIN });
  await once(s, 'host:ok');
  return s;
}
async function startGame(h) {
  h.emit('host:cmd', { cmd: 'start' });
  // aftellen duurt 3,6 s
  for (;;) { const st = await once(h, 'host:state', 6000); if (st.phase === 'running') return st; }
}
const healthz = async (port) => (await fetch(`http://localhost:${port}/healthz`)).json();
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pp-robust-'));
// Ook bij een mislukte test geen server laten draaien (anders blijft `node --test` hangen)
test.after(() => { for (const p of spawned) if (p.exitCode_ === undefined) p.kill('SIGKILL'); });

test('rare of kwaadaardige berichten laten de server niet crashen', async () => {
  const port = 3911, dataDir = tmpDir();
  const srv = await startServer({ port, dataDir });
  try {
    const h = await host(port);
    await startGame(h); // sommige paden (nav naar een andere kamer) bestaan alleen tijdens het spel

    const evil = await checkin(port, 'Mallory');
    const events = ['hello', 'checkin', 'move', 'chat', 'action', 'look', 'nav', 'inspect', 'share', 'answer', 'checkout', 'host:auth', 'host:watch', 'host:cmd'];
    const payloads = [null, 'x', 42, true, [], [1, 2], { room: 'toString' }, { room: '__proto__' }, { room: 'constructor' },
      { qid: '__proto__', value: 'A' }, { qid: 'toString', value: null }, { key: '__proto__' }, { x: 1e9, y: -5 }, { look: null, motto: 5 }, { text: { a: 1 }, channel: 'team' }];
    for (const ev of events) {
      if (ev === 'checkout') continue; // die gooit Mallory er netjes uit; apart getest hieronder
      for (const pl of payloads) evil.emit(ev, pl);
    }
    // ook een verbinding zonder speler
    const anon = client(port); await once(anon, 'connect');
    for (const ev of events) for (const pl of payloads) anon.emit(ev, pl);
    await sleep(800);

    assert.equal(srv.exitCode_, undefined, `server is gestopt:\n${srv.out}`);
    assert.equal((await healthz(port)).ok, true);
    assert.doesNotMatch(srv.out, /Onverwachte fout|Onafgehandelde promise/, 'een fout bereikte het laatste vangnet');
    // een normale speler kan nog gewoon inchecken en chatten
    const alice = await checkin(port, 'Alice');
    alice.emit('chat', { text: 'constructor' }); // werd vroeger als emote opgevat en verdween
    const msg = await once(alice, 'chat');
    assert.equal(msg.text, 'constructor');
    for (const s of [h, evil, anon, alice]) s.close();
  } finally { await stopServer(srv); fs.rmSync(dataDir, { recursive: true, force: true }); }
});

test('navigeren en direct uitchecken (of gekickt worden) crasht de server niet', async () => {
  const port = 3912, dataDir = tmpDir();
  const srv = await startServer({ port, dataDir });
  try {
    const h = await host(port);
    await startGame(h);
    for (let i = 0; i < 5; i++) {
      const s = await checkin(port, `Racer${i}`);
      s.emit('nav', { room: 'gang_divisies' });
      s.emit('checkout'); // binnen de 200 ms vertraging van nav
      s.close();
    }
    const k = await checkin(port, 'Kickme');
    const st = await once(h, 'host:state');
    const id = st.players.find((p) => p.name === 'Kickme').id;
    k.emit('nav', { room: 'gang_divisies' });
    h.emit('host:cmd', { cmd: 'kick', id });
    await sleep(600);

    assert.equal(srv.exitCode_, undefined, `server is gestopt:\n${srv.out}`);
    assert.doesNotMatch(srv.out, /Onverwachte fout|Fout in socket-event/);
    const after = await once(h, 'host:state');
    assert.ok(!after.players.some((p) => p.name === 'Kickme'), 'gekickte speler is teruggekomen');
    h.close(); k.close();
  } finally { await stopServer(srv); fs.rmSync(dataDir, { recursive: true, force: true }); }
});

test('regie-PIN: na 10 foute pogingen een minuut geblokkeerd', async () => {
  const port = 3913, dataDir = tmpDir();
  const srv = await startServer({ port, dataDir });
  try {
    const s = client(port); await once(s, 'connect');
    for (let i = 0; i < 10; i++) { s.emit('host:auth', { pin: `fout-${i}` }); assert.equal((await once(s, 'host:denied')), undefined); }
    s.emit('host:auth', { pin: PIN }); // zelfs de juiste PIN wordt nu even geweigerd
    assert.deepEqual(await once(s, 'host:denied'), { reason: 'throttled' });
    s.close();
  } finally { await stopServer(srv); fs.rmSync(dataDir, { recursive: true, force: true }); }
});

test('productie zonder login: standaard- of te korte PIN wordt geweigerd', async () => {
  const dataDir = tmpDir();
  try {
    await assert.rejects(startServer({ port: 3914, dataDir, env: { NODE_ENV: 'production', HOST_PIN: '' } }), /HOST_PIN moet in productie/);
    await assert.rejects(startServer({ port: 3914, dataDir, env: { NODE_ENV: 'production', HOST_PIN: 'pension' } }), /HOST_PIN moet in productie/);
    await assert.rejects(startServer({ port: 3914, dataDir, env: { NODE_ENV: 'production', HOST_PIN: 'kort' } }), /HOST_PIN moet in productie/);
    const ok = await startServer({ port: 3914, dataDir, env: { NODE_ENV: 'production', HOST_PIN: 'een-goede-pin' } });
    await stopServer(ok);
  } finally { fs.rmSync(dataDir, { recursive: true, force: true }); }
});

test('herstart tijdens het spel: status atomair bewaard, spel komt gepauzeerd terug', async () => {
  const port = 3915, dataDir = tmpDir();
  let srv = await startServer({ port, dataDir });
  try {
    const h = await host(port);
    const st = await startGame(h);
    const p = await checkin(port, 'Bob');
    await sleep(500);
    h.close(); p.close();
    await stopServer(srv);

    const file = path.join(dataDir, 'state.json');
    assert.ok(JSON.parse(fs.readFileSync(file, 'utf8')).players.some((x) => x.name === 'Bob'));
    assert.deepEqual(fs.readdirSync(dataDir).filter((f) => f.endsWith('.tmp')), [], 'tijdelijk bestand blijft achter');

    await sleep(2000); // "downtime": deze tijd mag niet van de klok af gaan
    srv = await startServer({ port, dataDir });
    const h2 = await host(port);
    const st2 = await once(h2, 'host:state');
    assert.equal(st2.phase, 'paused');
    assert.ok(st2.remainingMs > st.durationMs - 3000 && st2.remainingMs <= st.durationMs, `resterende tijd ${st2.remainingMs} vs ${st.durationMs}`);
    assert.ok(st2.players.some((x) => x.name === 'Bob'));
    h2.close();

    // kapot state-bestand: server start toch, met een waarschuwing
    await stopServer(srv);
    fs.writeFileSync(file, '{"savedAt": 1, "pha');
    srv = await startServer({ port, dataDir });
    assert.match(srv.out, /onleesbaar/);
    assert.equal((await healthz(port)).phase, 'lobby');
  } finally { await stopServer(srv); fs.rmSync(dataDir, { recursive: true, force: true }); }
});
