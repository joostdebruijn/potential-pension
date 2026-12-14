// Integratietest: de echte server met AUTH_MODE=oidc tegen de mock-IdP.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io as ioc } from 'socket.io-client';
import { startMockIdp, TEST_TENANT, TEST_CLIENT, TEST_SECRET } from './mock-idp.js';

const IDP_PORT = 4201, APP_PORT = 3901, APP = `http://localhost:${APP_PORT}`;
let idp, srv, dataDir;

function env(extra = {}) {
  return {
    ...process.env, HTTPS_PROXY: '', HTTP_PROXY: '', https_proxy: '', http_proxy: '',
    PORT: String(APP_PORT), AUTH_MODE: 'oidc', PUBLIC_URL: APP, DATA_DIR: dataDir,
    OIDC_AUTHORITY: `http://localhost:${IDP_PORT}/${TEST_TENANT}/v2.0`, OIDC_TENANT_ID: TEST_TENANT,
    OIDC_CLIENT_ID: TEST_CLIENT, OIDC_CLIENT_SECRET: TEST_SECRET, OIDC_ALLOW_INSECURE_HTTP: 'true',
    SESSION_SECRET: 'een-heel-lang-test-geheim-van-minstens-32-tekens!!', ...extra,
  };
}
function startServer(extra) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['server/index.js'], { env: env(extra), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    const onData = (d) => { out += d; if (out.includes('POTENTIAL PENSION is open')) resolve(p); };
    p.stdout.on('data', onData); p.stderr.on('data', (d) => { out += d; });
    p.on('exit', (code) => reject(new Error(`server stopte (${code}): ${out}`)));
    setTimeout(() => reject(new Error('timeout: ' + out)), 8000);
  });
}

// Eenvoudige cookie-jar per "browser"
class Browser {
  constructor() { this.jar = new Map(); }
  header() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '); }
  store(res) {
    for (const c of res.headers.getSetCookie()) {
      const [kv, ...attrs] = c.split(';'); const i = kv.indexOf('=');
      const k = kv.slice(0, i).trim(), v = kv.slice(i + 1).trim();
      if (!v || attrs.some((a) => /expires=Thu, 01 Jan 1970/i.test(a))) this.jar.delete(k); else this.jar.set(k, v);
    }
  }
  async get(url, opts = {}) {
    const res = await fetch(url.startsWith('http') ? url : APP + url, { redirect: 'manual', ...opts, headers: { cookie: this.header(), ...(opts.headers || {}) } });
    if (new URL(res.url || APP).origin === APP || (url.startsWith('/') || url.startsWith(APP))) this.store(res);
    return res;
  }
  async login(user, returnTo = '/') {
    let r = await this.get(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
    assert.equal(r.status, 302);
    const authz = new URL(r.headers.get('location')); authz.searchParams.set('mock_user', user);
    r = await fetch(authz, { redirect: 'manual' });
    assert.equal(r.status, 302);
    const cb = r.headers.get('location');
    r = await this.get(cb);
    return { res: r, callback: cb };
  }
}
const socketFor = (b, extraHeaders = {}) => ioc(APP, { transports: ['websocket'], extraHeaders: { cookie: b.header(), origin: APP, ...extraHeaders }, reconnection: false, forceNew: true });
const once = (s, ev, ms = 3000) => new Promise((res, rej) => { s.once(ev, res); setTimeout(() => rej(new Error(`geen ${ev}`)), ms); });

test.before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-test-'));
  idp = await startMockIdp({ port: IDP_PORT, quiet: true });
  srv = await startServer();
});
test.after(async () => {
  // eerst wachten tot de server echt weg is: die schrijft bij het afsluiten nog state.json
  if (srv && srv.exitCode === null) await new Promise((r) => { srv.once('exit', r); srv.kill('SIGTERM'); });
  await idp?.close(); fs.rmSync(dataDir, { recursive: true, force: true });
});

test('zonder sessie: pagina stuurt door naar login, met PKCE/state/nonce', async () => {
  const b = new Browser();
  let r = await b.get('/');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/auth/login?returnTo=%2F');
  r = await b.get('/auth/login?returnTo=%2Fregie');
  const u = new URL(r.headers.get('location'));
  assert.equal(u.origin, `http://localhost:${IDP_PORT}`);
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(u.searchParams.get('state') && u.searchParams.get('nonce'));
  assert.equal(u.searchParams.get('redirect_uri'), `${APP}/auth/callback`);
  const txn = r.headers.getSetCookie().find((c) => c.startsWith('pp_txn_'));
  assert.match(txn, /HttpOnly/i); assert.match(txn, /SameSite=Lax/i);
  assert.equal(r.headers.get('cache-control'), 'no-store');
});

test('volledige login als speler; regie geweigerd', async () => {
  const b = new Browser();
  const { res } = await b.login('kim', '/?debug');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/?debug');
  assert.ok(b.jar.has('pp_session'));
  assert.ok(![...b.jar.keys()].some((k) => k.startsWith('pp_txn_')), 'transactiecookie moet opgeruimd zijn');
  assert.equal((await b.get('/')).status, 200);
  assert.equal((await b.get('/regie')).status, 403);
  assert.equal((await b.get('/api/join')).status, 403);
  const me = await (await b.get('/auth/me')).json();
  assert.equal(me.user.name, 'Kim');
  assert.equal(me.user.host, false);
});

test('regie toegankelijk met app-rol Pension.Regie', async () => {
  const b = new Browser();
  await b.login('joost');
  assert.equal((await b.get('/regie')).status, 200);
  assert.equal((await b.get('/api/join')).status, 200);
});

test('callback zonder transactiecookie (login-CSRF / andere browser) wordt geweigerd', async () => {
  const victim = new Browser(), attacker = new Browser();
  let r = await attacker.get('/auth/login');
  const authz = new URL(r.headers.get('location')); authz.searchParams.set('mock_user', 'sanne');
  const cb = (await fetch(authz, { redirect: 'manual' })).headers.get('location');
  r = await victim.get(cb);
  assert.equal(r.status, 400);
  assert.ok(!victim.jar.has('pp_session'));
});

test('callback kan niet opnieuw worden afgespeeld', async () => {
  const b = new Browser();
  const { callback } = await b.login('sanne');
  b.jar.delete('pp_session');
  const r = await b.get(callback);
  assert.equal(r.status, 400);
  assert.ok(!b.jar.has('pp_session'));
});

test('gemanipuleerde sessiecookie wordt genegeerd', async () => {
  const b = new Browser();
  await b.login('kim');
  const v = b.jar.get('pp_session');
  b.jar.set('pp_session', v.slice(0, -4) + (v.endsWith('AAAA') ? 'BBBB' : 'AAAA'));
  assert.equal((await b.get('/')).status, 302);
});

test('weigering bij de IdP geeft een nette foutpagina', async () => {
  const b = new Browser();
  const r = await b.get('/auth/login');
  const state = new URL(r.headers.get('location')).searchParams.get('state');
  const res = await b.get(`/auth/callback?error=access_denied&error_description=nee&state=${state}`);
  assert.equal(res.status, 400);
  assert.match(await res.text(), /Inloggen mislukt/);
});

test('Socket.io: zonder sessie geweigerd', async () => {
  const s = socketFor(new Browser());
  const err = await once(s, 'connect_error');
  assert.equal(err.message, 'unauthorized');
  s.close();
});

test('Socket.io: vreemde origin geweigerd (CSWSH)', async () => {
  const b = new Browser(); await b.login('kim');
  const s = socketFor(b, { origin: 'http://evil.example' });
  await once(s, 'connect_error');
  s.close();
});

test('Socket.io: naam komt uit Entra, regie-auth volgt de rol', async () => {
  const kim = new Browser(); await kim.login('kim');
  const s = socketFor(kim);
  await once(s, 'connect');
  s.emit('hello', {});
  const w = await once(s, 'welcome');
  assert.equal(w.needCheckin, true);
  assert.equal(w.identity.name, 'Kim');
  s.emit('checkin', { name: 'IkBenDeDirecteur', look: {} });
  const w2 = await once(s, 'welcome');
  assert.equal(w2.me.name, 'Kim');
  s.emit('host:auth', { pin: 'pension' });
  assert.deepEqual(await once(s, 'host:denied'), { reason: 'role' });
  s.close();
  // zelfde gebruiker, nieuwe verbinding (bv. ander apparaat): zelfde speler
  const s2 = socketFor(kim); await once(s2, 'connect'); s2.emit('hello', {});
  const w3 = await once(s2, 'welcome');
  assert.equal(w3.me.id, w2.me.id);
  s2.close();

  const joost = new Browser(); await joost.login('joost');
  const h = socketFor(joost); await once(h, 'connect');
  h.emit('host:auth', {});
  await once(h, 'host:ok');
  h.close();
});

test('vrij rondkijken: ook bezoekers moeten inloggen, en alleen de regie-rol zet het aan', async () => {
  const sanne = new Browser(), joost = new Browser();
  await sanne.login('sanne'); await joost.login('joost');
  const h = socketFor(joost), s = socketFor(sanne);
  await Promise.all([once(h, 'connect'), once(s, 'connect')]);
  const ok = once(h, 'host:ok'); h.emit('host:auth', {}); await ok;
  const state = async (phase) => { for (;;) { const st = await once(h, 'host:state'); if (st.phase === phase) return st; } };
  s.emit('host:auth', {}); s.emit('host:cmd', { cmd: 'explore' });
  await new Promise((r) => setTimeout(r, 400));
  assert.equal((await once(h, 'host:state')).phase, 'lobby');
  h.emit('host:cmd', { cmd: 'explore' }); await state('explore');

  const anon = socketFor(new Browser());
  assert.equal((await once(anon, 'connect_error')).message, 'unauthorized'); anon.close();
  assert.equal((await new Browser().get('/')).status, 302);

  const w = once(s, 'welcome'); s.emit('checkin', { name: 'Iemand anders' });
  const first = await w; assert.equal(first.me.name, 'Sanne'); assert.equal(first.me.team, null);
  const w2 = once(s, 'welcome'); h.emit('host:cmd', { cmd: 'exploreStop' });
  const after = await w2; assert.ok(after.me.team); assert.equal(after.identity.name, 'Sanne');
  h.close(); s.close();
});

test('uitloggen: alleen vanaf eigen origin, met end_session-redirect', async () => {
  const b = new Browser(); await b.login('kim');
  const stolen = b.jar.get('pp_session');
  let r = await b.get('/auth/logout', { method: 'POST', headers: { origin: 'http://evil.example' } });
  assert.equal(r.status, 403);
  r = await b.get('/auth/logout', { method: 'POST', headers: { origin: APP } });
  assert.equal(r.status, 200);
  const { redirect } = await r.json();
  const u = new URL(redirect);
  assert.match(u.pathname, /oauth2\/v2\.0\/logout$/);
  assert.equal(u.searchParams.get('post_logout_redirect_uri'), `${APP}/auth/logged-out`);
  assert.ok(!b.jar.has('pp_session'));
  assert.equal((await b.get('/')).status, 302);
  // een gekopieerde sessiecookie werkt na uitloggen ook niet meer
  const thief = new Browser(); thief.jar.set('pp_session', stolen);
  assert.equal((await thief.get('/')).status, 302);
});

test('security headers', async () => {
  const r = await new Browser().get('/auth/me');
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-powered-by'), null);
});

test('ongeldige configuratie: server weigert te starten', async () => {
  await assert.rejects(startServer({ PORT: '3902', SESSION_SECRET: 'te-kort' }), /SESSION_SECRET/);
  await assert.rejects(startServer({ PORT: '3903', OIDC_TENANT_ID: 'common' }), /tenant-GUID/);
});
