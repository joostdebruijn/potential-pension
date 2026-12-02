// =====================================================================
//  Authenticatie: routes (/auth/*), sessies, pagina-guards en Socket.io.
//  AUTH_MODE=none  -> geen login (zoals voorheen; regie met PIN)
//  AUTH_MODE=oidc  -> inloggen met Entra ID; regie via app-rol of allowlist
// =====================================================================
import crypto from 'node:crypto';
import * as jose from 'jose';
import { parse as parseCookie } from 'cookie';
import { OidcClient, OidcError, safeReturnTo } from './oidc.js';

export function createAuth(config) {
  const A = config.auth;
  const enabled = A.mode === 'oidc';
  const secure = config.publicUrl.startsWith('https://');
  const prefix = secure ? '__Host-' : '';         // __Host-: alleen Secure, Path=/, geen Domain
  const SESSION_COOKIE = `${prefix}pp_session`;
  const txnCookie = (state) => `${prefix}pp_txn_${state.slice(0, 12)}`;
  const baseCookie = { httpOnly: true, secure, sameSite: 'lax', path: '/' };

  // Aparte sleutels per doel, afgeleid van SESSION_SECRET (HKDF)
  const key = (info) => new Uint8Array(crypto.hkdfSync('sha256', A.sessionSecret || 'x'.repeat(32), 'potential-pension', info, 32));
  const KEYS = enabled ? { session: key('session-v1'), txn: key('oidc-txn-v1') } : null;

  async function seal(purpose, payload, ttlSec) {
    return new jose.EncryptJWT(payload).setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
      .setIssuedAt().setExpirationTime(`${ttlSec}s`).setAudience(purpose).setJti(crypto.randomUUID()).encrypt(KEYS[purpose]);
  }
  // Ingetrokken sessies (na uitloggen) tot hun verloopdatum
  const revoked = new Map(); // jti -> exp (ms)
  setInterval(() => { const t = Date.now(); for (const [j, e] of revoked) if (e < t) revoked.delete(j); }, 60_000).unref();
  async function unseal(purpose, token) {
    if (!token || token.length > 8192) return null;
    try { return (await jose.jwtDecrypt(token, KEYS[purpose], { audience: purpose, clockTolerance: 5 })).payload; } catch { return null; }
  }

  const oidc = enabled ? new OidcClient({
    authority: A.authority, clientId: A.clientId, clientSecret: A.clientSecret,
    redirectUri: `${config.publicUrl}/auth/callback`, scopes: A.scopes,
    tenantId: A.tenantId, discoveryTtlSec: A.discoveryTtlSec,
    clockToleranceSec: A.clockToleranceSec, allowInsecureHttp: A.allowInsecureHttp, prompt: A.prompt,
  }) : null;

  function userFromClaims(c) {
    const roles = Array.isArray(c.roles) ? c.roles.map(String) : [];
    const email = String(c.preferred_username || c.email || c.upn || '').toLowerCase();
    const fullName = String(c.name || email.split('@')[0] || 'Gast').replace(/[<>]/g, '').trim();
    const first = fullName.split(/\s+/)[0];
    const host = roles.some((r) => A.hostRoles.includes(r)) || (!!email && A.hostUsers.includes(email));
    const player = host || !A.playerRoles.length || roles.some((r) => A.playerRoles.includes(r));
    return { id: String(c.oid || c.sub), tid: c.tid, name: (A.nameStyle === 'full' ? fullName : first).slice(0, 18), fullName: fullName.slice(0, 60), email: email.slice(0, 120), host, player };
  }

  async function userFromCookieHeader(header) {
    if (!enabled) return null;
    const cookies = parseCookie(header || '');
    const s = await unseal('session', cookies[SESSION_COOKIE]);
    if (!s || revoked.has(s.jti)) return null;
    return s.user || null;
  }

  // ---------------------------------------------------------- HTML-pagina voor fouten
  const page = (title, html, status = 200) => ({ status, body: `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Potential Pension</title><link rel="stylesheet" href="/css/style.css"></head>
<body class="authpage"><div class="win" style="position:relative;margin:12vh auto 0;width:min(480px,92vw)"><div class="win-title"><span class="t">${title}</span></div><div class="win-body read">${html}</div></div></body></html>` });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const noStore = (res) => res.set('Cache-Control', 'no-store');

  // ---------------------------------------------------------- routes
  function routes(app) {
    app.get('/auth/me', async (req, res) => {
      noStore(res);
      if (!enabled) return res.json({ mode: 'none' });
      const user = await userFromCookieHeader(req.headers.cookie);
      if (!user) return res.status(401).json({ mode: 'oidc', authenticated: false });
      res.json({ mode: 'oidc', authenticated: true, user: { name: user.name, fullName: user.fullName, email: user.email, host: user.host } });
    });
    if (!enabled) return;

    app.get('/auth/login', async (req, res) => {
      noStore(res);
      try {
        const { url, txn } = await oidc.createAuthRequest({ returnTo: req.query.returnTo });
        res.cookie(txnCookie(txn.state), await seal('txn', txn, 600), { ...baseCookie, maxAge: 600_000 });
        res.redirect(302, url);
      } catch (e) {
        console.error('✖  OIDC login kon niet starten:', e.message);
        const p = page('Inloggen lukt even niet', '<p>De verbinding met Microsoft Entra ID kon niet worden gemaakt. Probeer het zo opnieuw.</p><p><a class="btn" href="/auth/login">Opnieuw proberen</a></p>', 503);
        res.status(p.status).send(p.body);
      }
    });

    app.get('/auth/callback', async (req, res) => {
      noStore(res);
      const state = typeof req.query.state === 'string' ? req.query.state : '';
      const cookies = parseCookie(req.headers.cookie || '');
      const name = /^[A-Za-z0-9_-]{12,}$/.test(state) ? txnCookie(state) : null;
      const txn = name ? await unseal('txn', cookies[name]) : null;
      if (name) res.clearCookie(name, baseCookie); // eenmalig bruikbaar
      try {
        const q = Object.fromEntries(Object.entries(req.query).map(([k, v]) => [k, Array.isArray(v) ? '' : v]));
        const { claims } = await oidc.handleCallback(q, txn);
        const user = userFromClaims(claims);
        if (!user.player) {
          console.warn(`✖  Login geweigerd voor ${user.email}: geen spelersrol`);
          const p = page('Geen toegang', `<p>Hoi ${esc(user.fullName)}, je account heeft (nog) geen toegang tot het Potential Pension.</p><p>Vraag Joost of Ashley om je toe te voegen.</p>`, 403);
          return res.status(p.status).send(p.body);
        }
        res.cookie(SESSION_COOKIE, await seal('session', { user }, A.sessionHours * 3600), { ...baseCookie, maxAge: A.sessionHours * 3600_000 });
        console.log(`🔑 ${user.email || user.id} logt in${user.host ? ' (regie)' : ''}`);
        res.redirect(302, safeReturnTo(txn.returnTo));
      } catch (e) {
        const known = e instanceof OidcError;
        console.warn(`✖  OIDC-callback geweigerd [${known ? e.code : 'onverwacht'}]: ${e.message}${e.detail ? ` – ${e.detail}` : ''}`);
        const p = page('Inloggen mislukt', `<p>${esc(known ? e.message : 'Er ging iets mis bij het inloggen.')}</p><p><a class="btn green" href="/auth/login">Opnieuw inloggen</a></p>`, 400);
        res.status(p.status).send(p.body);
      }
    });

    app.post('/auth/logout', sameOriginOnly, async (req, res) => {
      noStore(res);
      const s = await unseal('session', parseCookie(req.headers.cookie || '')[SESSION_COOKIE]);
      if (s?.jti) revoked.set(s.jti, s.exp * 1000);
      res.clearCookie(SESSION_COOKIE, baseCookie);
      res.json({ redirect: await oidc.endSessionUrl(`${config.publicUrl}/auth/logged-out`) });
    });
    app.get('/auth/logged-out', (req, res) => {
      const p = page('Uitgecheckt', '<p>Je bent uitgelogd. Tot ziens in het Potential Pension! 👋</p><p><a class="btn green" href="/auth/login">Opnieuw inloggen</a></p>');
      res.send(p.body);
    });
  }

  // POST-verzoeken alleen vanaf onze eigen site
  function sameOriginOnly(req, res, next) {
    if (!originAllowed(req.headers.origin, req)) return res.status(403).json({ error: 'origin' });
    next();
  }
  function expectedOrigin(req) {
    if (config.publicUrl) return new URL(config.publicUrl).origin;
    return `${req.headers['x-forwarded-proto'] && config.trustProxy ? req.headers['x-forwarded-proto'].split(',')[0] : (req.socket.encrypted ? 'https' : 'http')}://${req.headers.host}`;
  }
  function originAllowed(origin, req) {
    if (!origin) return true; // same-origin GET's sturen soms geen Origin; browsers sturen 'm wel bij cross-site
    return origin === expectedOrigin(req);
  }

  // ---------------------------------------------------------- pagina-guards
  const PLAYER_PAGES = new Set(['/', '/index.html']);
  const HOST_PAGES = new Set(['/regie', '/regie.html', '/preview', '/preview.html', '/api/join']);
  async function guard(req, res, next) {
    if (!enabled) return next();
    const isHost = HOST_PAGES.has(req.path);
    if (!isHost && !PLAYER_PAGES.has(req.path)) return next();
    const user = await userFromCookieHeader(req.headers.cookie);
    if (!user) {
      if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'login' });
      return res.redirect(302, `/auth/login?returnTo=${encodeURIComponent(safeReturnTo(req.originalUrl))}`);
    }
    if (isHost && !user.host) {
      const p = page('Alleen voor de directie', `<p>Hoi ${esc(user.name)}! De regiekamer is alleen voor de Pension-directie.</p><p><a class="btn green" href="/">Naar het spel</a></p>`, 403);
      return res.status(p.status).send(p.body);
    }
    req.user = user;
    next();
  }

  // ---------------------------------------------------------- Socket.io
  function socketAllowRequest(req, cb) {
    // Tegen Cross-Site WebSocket Hijacking: alleen verbindingen vanaf onze eigen origin
    cb(null, originAllowed(req.headers.origin, req));
  }
  async function socketMiddleware(socket, next) {
    if (!enabled) return next();
    const user = await userFromCookieHeader(socket.request.headers.cookie);
    if (!user) return next(new Error('unauthorized'));
    socket.data.user = user;
    next();
  }

  return { enabled, routes, guard, socketAllowRequest, socketMiddleware, oidc, userFromClaims };
}
