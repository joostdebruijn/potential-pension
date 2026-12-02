// =====================================================================
//  Test-IdP die zich gedraagt als Microsoft Entra ID (v2-endpoints).
//  ALLEEN voor lokaal testen en de automatische tests – nooit in productie.
//
//  Los starten:  npm run mock-idp      (luistert op http://localhost:4000)
//  Gebruikers kies je op een klein inlogscherm; Joost en Ashley hebben de rol Pension.Regie.
// =====================================================================
import http from 'node:http';
import crypto from 'node:crypto';
import * as jose from 'jose';

export const TEST_TENANT = '11111111-2222-3333-4444-555555555555';
export const TEST_CLIENT = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
export const TEST_SECRET = 'test-secret-voor-de-mock-idp';

export const USERS = {
  joost:  { oid: '0b0b0b0b-0000-0000-0000-000000000001', name: 'Joost van Pension', preferred_username: 'joost@cbr.test', roles: ['Pension.Regie'] },
  ashley: { oid: '0b0b0b0b-0000-0000-0000-000000000002', name: 'Ashley de Directeur', preferred_username: 'ashley@cbr.test', roles: ['Pension.Regie'] },
  kim:    { oid: '0b0b0b0b-0000-0000-0000-000000000003', name: 'Kim Speler', preferred_username: 'kim@cbr.test', roles: [] },
  sanne:  { oid: '0b0b0b0b-0000-0000-0000-000000000004', name: 'Sanne Speler', preferred_username: 'sanne@cbr.test', roles: [] },
};

export async function startMockIdp({ port = 4000, tenantId = TEST_TENANT, clientId = TEST_CLIENT, clientSecret = TEST_SECRET, quiet = false } = {}) {
  const base = `http://localhost:${port}`;
  const issuer = `${base}/${tenantId}/v2.0`;
  let keys = [await newKey()];
  const codes = new Map();
  const stats = { discovery: 0, jwks: 0, token: 0 };
  // Knoppen voor negatieve tests
  const ctl = { tamper: null, down: false, userOverride: null };

  async function newKey() {
    const { publicKey, privateKey } = await jose.generateKeyPair('RS256', { extractable: true });
    const jwk = await jose.exportJWK(publicKey);
    jwk.kid = crypto.randomBytes(8).toString('hex'); jwk.use = 'sig'; jwk.alg = 'RS256';
    return { jwk, privateKey };
  }
  const discovery = () => ({
    issuer,
    authorization_endpoint: `${base}/${tenantId}/oauth2/v2.0/authorize`,
    token_endpoint: `${base}/${tenantId}/oauth2/v2.0/token`,
    jwks_uri: `${base}/${tenantId}/discovery/v2.0/keys`,
    end_session_endpoint: `${base}/${tenantId}/oauth2/v2.0/logout`,
    response_modes_supported: ['query', 'fragment', 'form_post'],
    response_types_supported: ['code', 'id_token', 'code id_token', 'id_token token'],
    scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
    subject_types_supported: ['pairwise'],
    id_token_signing_alg_values_supported: ['RS256'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'private_key_jwt', 'client_secret_basic'],
    claims_supported: ['sub', 'iss', 'aud', 'exp', 'iat', 'nonce', 'name', 'preferred_username', 'oid', 'tid', 'ver'],
  });

  async function idToken(user, nonce) {
    const t = ctl.tamper;
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      ver: '2.0', tid: t === 'wrongTid' ? '99999999-9999-9999-9999-999999999999' : tenantId,
      oid: user.oid, name: user.name, preferred_username: user.preferred_username,
      nonce: t === 'wrongNonce' ? 'nonce-van-iemand-anders-nonce-van-iemand-xx' : nonce,
      ...(user.roles.length ? { roles: user.roles } : {}),
      ...(t === 'multiAud' ? { azp: 'iemand-anders' } : {}),
    };
    if (t === 'noOid') delete claims.oid;
    if (t === 'algNone') {
      const head = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const body = Buffer.from(JSON.stringify({ ...claims, iss: issuer, aud: clientId, sub: user.oid, iat: now, nbf: now, exp: now + 3600 })).toString('base64url');
      return `${head}.${body}.`;
    }
    if (t === 'hs256') { // key-confusion-poging: HMAC met de publieke sleutel als geheim
      return new jose.SignJWT({ ...claims }).setProtectedHeader({ alg: 'HS256', kid: keys[0].jwk.kid })
        .setIssuer(issuer).setAudience(clientId).setSubject(user.oid).setIssuedAt().setExpirationTime('1h')
        .sign(new TextEncoder().encode(JSON.stringify(keys[0].jwk)));
    }
    const key = t === 'badSig' ? (await newKey()) : keys[0];
    return new jose.SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: keys[0].jwk.kid, typ: 'JWT' })
      .setIssuer(t === 'wrongIss' ? `${base}/00000000-0000-0000-0000-000000000000/v2.0` : issuer)
      .setAudience(t === 'wrongAud' ? 'een-andere-app' : t === 'multiAud' ? [clientId, 'een-andere-app'] : clientId)
      .setSubject(user.oid)
      .setIssuedAt(t === 'oldIat' ? now - 7200 : now)
      .setNotBefore(t === 'future' ? now + 3600 : now)
      .setExpirationTime(t === 'expired' ? now - 600 : now + 3600)
      .sign(key.privateKey);
  }

  const send = (res, status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
  const readBody = (req) => new Promise((r) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => r(b)); });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, base);
    const p = url.pathname.replace(`/${tenantId}`, '');
    if (ctl.down) return send(res, 503, { error: 'temporarily_unavailable' });
    if (p === '/v2.0/.well-known/openid-configuration') { stats.discovery++; return send(res, 200, ctl.tamper === 'discoIssuer' ? { ...discovery(), issuer: 'https://evil.example/v2.0' } : discovery()); }
    if (p === '/discovery/v2.0/keys') { stats.jwks++; return send(res, 200, { keys: keys.map((k) => k.jwk) }); }

    if (p === '/oauth2/v2.0/authorize') {
      const q = Object.fromEntries(url.searchParams);
      const err = (m) => send(res, 400, `<h1>AADSTS-mock: ${m}</h1>`, { 'content-type': 'text/html' });
      if (q.client_id !== clientId) return err('onbekende client_id');
      if (q.response_type !== 'code') return err('response_type moet code zijn');
      if (q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge || '')) return err('PKCE S256 verplicht');
      if (!q.state || !q.nonce || !q.redirect_uri) return err('state/nonce/redirect_uri ontbreekt');
      const who = ctl.userOverride || q.mock_user;
      if (!who) { // eenvoudig inlogscherm
        const links = Object.entries(USERS).map(([k, u]) => `<li><a id="u-${k}" href="${url.pathname}?${new URLSearchParams({ ...q, mock_user: k })}">${u.name}</a> <small>${u.roles.join(', ') || 'speler'}</small></li>`).join('');
        return send(res, 200, `<!doctype html><meta charset=utf-8><title>Mock Entra login</title><body style="font-family:sans-serif;padding:2em"><h2>🔐 Mock Entra ID – kies een testgebruiker</h2><ul>${links}</ul><p><a id="deny" href="${q.redirect_uri}?error=access_denied&error_description=De+gebruiker+weigerde&state=${encodeURIComponent(q.state)}">Weigeren</a></p>`, { 'content-type': 'text/html' });
      }
      const user = USERS[who]; if (!user) return err('onbekende gebruiker');
      const code = crypto.randomBytes(32).toString('base64url');
      codes.set(code, { challenge: q.code_challenge, nonce: q.nonce, redirect_uri: q.redirect_uri, user, exp: Date.now() + 60_000 });
      const back = new URL(q.redirect_uri);
      back.searchParams.set('code', code);
      back.searchParams.set('state', ctl.tamper === 'wrongState' ? 'x'.repeat(43) : q.state);
      res.writeHead(302, { location: back.toString() }); return res.end();
    }

    if (p === '/oauth2/v2.0/token' && req.method === 'POST') {
      stats.token++;
      const f = Object.fromEntries(new URLSearchParams(await readBody(req)));
      const fail = (error, d) => send(res, 400, { error, error_description: d });
      if (f.grant_type !== 'authorization_code') return fail('unsupported_grant_type', 'grant_type');
      if (f.client_id !== clientId || f.client_secret !== clientSecret) return fail('invalid_client', 'AADSTS7000215: Invalid client secret');
      const c = codes.get(f.code); codes.delete(f.code); // eenmalig
      if (!c || c.exp < Date.now()) return fail('invalid_grant', 'AADSTS70008: code verlopen of al gebruikt');
      if (c.redirect_uri !== f.redirect_uri) return fail('invalid_grant', 'redirect_uri komt niet overeen');
      const ch = crypto.createHash('sha256').update(f.code_verifier || '').digest('base64url');
      if (ch !== c.challenge) return fail('invalid_grant', 'AADSTS501481: code_verifier klopt niet (PKCE)');
      return send(res, 200, { token_type: 'Bearer', scope: 'openid profile email', expires_in: 3600, access_token: 'mock-access-token', id_token: await idToken(c.user, c.nonce) });
    }

    if (p === '/oauth2/v2.0/logout') {
      const to = url.searchParams.get('post_logout_redirect_uri') || '/';
      res.writeHead(302, { location: to }); return res.end();
    }
    send(res, 404, { error: 'not_found' });
  });
  await new Promise((r) => server.listen(port, r));
  if (!quiet) console.log(`🔐 Mock Entra ID op ${issuer}`);
  return {
    issuer, base, ctl, stats, codes,
    async rotateKeys() { keys = [await newKey(), ...keys].slice(0, 2); },
    async mintCode(userKey, { challenge, nonce, redirect_uri }) {
      const code = crypto.randomBytes(32).toString('base64url');
      codes.set(code, { challenge, nonce, redirect_uri, user: USERS[userKey], exp: Date.now() + 60_000 });
      return code;
    },
    close: () => new Promise((r) => server.close(r)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startMockIdp({ port: Number(process.env.MOCK_IDP_PORT || 4000) }).then((m) => {
    console.log(`\nStart het spel ernaast met:\n  AUTH_MODE=oidc OIDC_AUTHORITY=${m.issuer} OIDC_TENANT_ID=${TEST_TENANT} \\
  OIDC_CLIENT_ID=${TEST_CLIENT} OIDC_CLIENT_SECRET=${TEST_SECRET} \\
  SESSION_SECRET=$(openssl rand -base64 48) PUBLIC_URL=http://localhost:3000 OIDC_ALLOW_INSECURE_HTTP=true npm start\n`);
  });
}
