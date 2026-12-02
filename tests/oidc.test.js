// Unit-tests voor de OIDC-client: happy flow en aanvalsscenario's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OidcClient, OidcError, safeReturnTo, pkceChallenge, randomToken } from '../server/auth/oidc.js';
import { startMockIdp, TEST_TENANT, TEST_CLIENT, TEST_SECRET } from './mock-idp.js';

const PORT = 4101;
const REDIRECT = 'http://localhost:3999/auth/callback';
let idp;
const client = (o = {}) => new OidcClient({
  authority: `http://localhost:${PORT}/${TEST_TENANT}/v2.0`, clientId: TEST_CLIENT, clientSecret: TEST_SECRET,
  redirectUri: REDIRECT, tenantId: TEST_TENANT, allowInsecureHttp: true, ...o,
});

// Simuleer de browser: autorisatie-URL "bezoeken" als testgebruiker en de callback-query teruggeven
async function authorize(c, user = 'kim', extra = {}) {
  const { url, txn } = await c.createAuthRequest({ returnTo: '/regie' });
  const u = new URL(url); u.searchParams.set('mock_user', user);
  const res = await fetch(u, { redirect: 'manual' });
  assert.equal(res.status, 302, 'authorize moet redirecten');
  const back = new URL(res.headers.get('location'));
  return { txn, query: { ...Object.fromEntries(back.searchParams), ...extra }, url: new URL(url) };
}
async function rejects(promise, code) {
  await assert.rejects(promise, (e) => { assert.ok(e instanceof OidcError, `verwacht OidcError, kreeg ${e}`); assert.equal(e.code, code, `${e.code}: ${e.message} ${e.detail || ''}`); return true; });
}

test.before(async () => { idp = await startMockIdp({ port: PORT, quiet: true }); });
test.after(async () => { await idp.close(); });
test.beforeEach(() => { idp.ctl.tamper = null; idp.ctl.down = false; });

test('autorisatie-URL bevat state, nonce en PKCE S256', async () => {
  const c = client();
  const { url, txn } = await c.createAuthRequest({ returnTo: '/regie' });
  const p = new URL(url).searchParams;
  assert.equal(p.get('response_type'), 'code');
  assert.equal(p.get('code_challenge_method'), 'S256');
  assert.equal(p.get('code_challenge'), pkceChallenge(txn.codeVerifier));
  assert.equal(p.get('state'), txn.state);
  assert.equal(p.get('nonce'), txn.nonce);
  assert.match(txn.codeVerifier, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(txn.state, txn.nonce);
  assert.equal(p.get('redirect_uri'), REDIRECT);
  assert.equal(txn.returnTo, '/regie');
});

test('happy flow levert gevalideerde claims op', async () => {
  const c = client();
  const { txn, query } = await authorize(c, 'joost');
  const { claims } = await c.handleCallback(query, txn);
  assert.equal(claims.name, 'Joost van Pension');
  assert.equal(claims.tid, TEST_TENANT);
  assert.deepEqual(claims.roles, ['Pension.Regie']);
});

test('discovery wordt gecachet', async () => {
  const c = client();
  const before = idp.stats.discovery;
  await c.discovery(); await c.discovery(); await Promise.all([c.discovery(), c.discovery()]);
  assert.equal(idp.stats.discovery - before, 1);
});

test('discovery: gelijktijdige aanroepen delen één request', async () => {
  const c = client();
  const before = idp.stats.discovery;
  await Promise.all(Array.from({ length: 10 }, () => c.discovery()));
  assert.equal(idp.stats.discovery - before, 1);
});

test('discovery: stale-if-error houdt de laatst bekende versie aan', async () => {
  const c = client({ discoveryTtlSec: 0 });
  const d1 = await c.discovery();
  idp.ctl.down = true;
  const origWarn = console.warn; console.warn = () => {};
  const d2 = await c.discovery();
  console.warn = origWarn;
  assert.equal(d2.issuer, d1.issuer);
});

test('discovery: afwijkende issuer wordt geweigerd', async () => {
  idp.ctl.tamper = 'discoIssuer';
  await rejects(client().discovery(), 'discovery_issuer');
});

test('discovery: http-endpoints geweigerd zonder allowInsecureHttp', async () => {
  await rejects(client({ allowInsecureHttp: false }).discovery(), 'discovery_invalid');
});

test('state: afwijkende state wordt geweigerd', async () => {
  const c = client();
  const { txn, query } = await authorize(c);
  await rejects(c.handleCallback({ ...query, state: randomToken() }, txn), 'state_mismatch');
});

test('state: geen transactie (geen cookie) wordt geweigerd', async () => {
  const c = client();
  const { query } = await authorize(c);
  await rejects(c.handleCallback(query, null), 'no_transaction');
});

test('state: verlopen transactie wordt geweigerd', async () => {
  const c = client();
  const { txn, query } = await authorize(c);
  await rejects(c.handleCallback(query, { ...txn, createdAt: Date.now() - 11 * 60_000 }), 'transaction_expired');
});

test('RFC 9207: afwijkende iss-parameter in de callback wordt geweigerd', async () => {
  const c = client();
  const { txn, query } = await authorize(c);
  await rejects(c.handleCallback({ ...query, iss: 'https://evil.example' }, txn), 'iss_mismatch');
});

test('PKCE: verkeerde code_verifier wordt door de IdP geweigerd', async () => {
  const c = client();
  const { txn, query } = await authorize(c);
  await rejects(c.handleCallback(query, { ...txn, codeVerifier: randomToken() }), 'token_error');
});

test('autorisatiecode is eenmalig bruikbaar', async () => {
  const c = client();
  const { txn, query } = await authorize(c);
  await c.handleCallback(query, txn);
  await rejects(c.handleCallback(query, txn), 'token_error');
});

test('IdP-fout in de callback wordt netjes doorgegeven', async () => {
  const c = client();
  const { txn } = await c.createAuthRequest();
  await rejects(c.handleCallback({ state: txn.state, error: 'access_denied', error_description: 'nee' }, txn), 'idp_error');
});

for (const [tamper, code] of [
  ['wrongNonce', 'nonce_mismatch'],
  ['wrongAud', 'id_token_invalid'],
  ['wrongIss', 'id_token_invalid'],
  ['expired', 'id_token_invalid'],
  ['future', 'id_token_invalid'],
  ['oldIat', 'id_token_invalid'],
  ['badSig', 'id_token_invalid'],
  ['algNone', 'id_token_invalid'],
  ['hs256', 'id_token_invalid'],
  ['wrongTid', 'tenant_mismatch'],
  ['noOid', 'id_token_invalid'],
  ['multiAud', 'azp_mismatch'],
]) {
  test(`id_token: ${tamper} wordt geweigerd`, async () => {
    const c = client();
    const { txn, query } = await authorize(c);
    idp.ctl.tamper = tamper;
    await rejects(c.handleCallback(query, txn), code);
  });
}

test('sleutelrotatie: nieuwe kid wordt automatisch opgehaald', async () => {
  const c = client({ jwksCooldownMs: 0 });
  let r = await authorize(c); await c.handleCallback(r.query, r.txn);
  const before = idp.stats.jwks;
  await idp.rotateKeys();
  await new Promise((res) => setTimeout(res, 50));
  r = await authorize(c);
  const { claims } = await c.handleCallback(r.query, r.txn);
  assert.ok(claims.oid);
  assert.ok(idp.stats.jwks > before, 'JWKS moet opnieuw opgehaald zijn');
});

test('safeReturnTo voorkomt open redirects', () => {
  assert.equal(safeReturnTo('/regie'), '/regie');
  assert.equal(safeReturnTo('/?debug'), '/?debug');
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/x\r\nSet-Cookie: a=b', '', null]) {
    assert.equal(safeReturnTo(bad), '/', String(bad));
  }
});
