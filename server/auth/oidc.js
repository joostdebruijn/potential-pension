// =====================================================================
//  OpenID Connect – Authorization Code Flow met PKCE (S256), state en nonce.
//  Gebouwd op `jose` (JWT-verificatie + JWKS). Getest tegen Microsoft Entra ID v2.
//
//  Wat hier gecontroleerd wordt:
//   - discovery: issuer moet exact gelijk zijn aan de verwachte authority,
//     endpoints moeten https zijn; document wordt gecachet (TTL) en bij een
//     storing blijft de laatst bekende versie in gebruik ("stale-if-error")
//   - state: willekeurig, eenmalig, gebonden aan de browser via een versleutelde
//     transactiecookie, constant-time vergeleken
//   - PKCE: code_verifier van 256 bit, code_challenge = BASE64URL(SHA256(verifier))
//   - id_token: handtekening via JWKS (sleutelrotatie ondersteund), alleen RS256,
//     iss, aud, exp, nbf, iat (max. leeftijd), nonce, azp bij meerdere audiences,
//     tid (tenant) en verplichte claims
// =====================================================================
import crypto from 'node:crypto';
import * as jose from 'jose';

export class OidcError extends Error {
  constructor(code, message, detail) { super(message); this.code = code; this.detail = detail; }
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');
export const randomToken = (bytes = 32) => b64url(crypto.randomBytes(bytes));
export const pkceChallenge = (verifier) => b64url(crypto.createHash('sha256').update(verifier).digest());
export function safeEqual(a, b) {
  const A = Buffer.from(String(a ?? '')), B = Buffer.from(String(b ?? ''));
  return A.length === B.length && A.length > 0 && crypto.timingSafeEqual(A, B);
}

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/; // 32 bytes base64url

export class OidcClient {
  /**
   * @param {object} o
   * @param {string} o.authority      bv. https://login.microsoftonline.com/<tenant>/v2.0
   * @param {string} o.clientId
   * @param {string} o.clientSecret
   * @param {string} o.redirectUri
   * @param {string} [o.scopes]
   * @param {string} [o.tenantId]     indien gezet moet de `tid`-claim hiermee overeenkomen
   * @param {number} [o.discoveryTtlSec]
   * @param {number} [o.clockToleranceSec]
   * @param {boolean} [o.allowInsecureHttp]
   * @param {string} [o.prompt]
   */
  constructor(o) {
    this.o = { scopes: 'openid profile email', discoveryTtlSec: 3600, clockToleranceSec: 120, maxTokenAgeSec: 3600, txnMaxAgeSec: 600, httpTimeoutMs: 10_000, jwksCooldownMs: 30_000, ...o };
    this.expectedIssuer = this.o.authority.replace(/\/+$/, '');
    this.disco = null; this.discoAt = 0; this.discoPending = null;
    this.jwks = null; this.jwksUri = null;
  }

  // ---------------------------------------------------------- discovery
  async discovery({ force = false } = {}) {
    const fresh = this.disco && Date.now() - this.discoAt < this.o.discoveryTtlSec * 1000;
    if (fresh && !force) return this.disco;
    if (!this.discoPending) {
      this.discoPending = this.#fetchDiscovery()
        .then((d) => { this.disco = d; this.discoAt = Date.now(); return d; })
        .catch((e) => {
          if (this.disco) { // stale-if-error: liever een iets oudere config dan helemaal geen login
            console.warn(`⚠  OIDC discovery verversen mislukt, oude versie blijft in gebruik: ${e.message}`);
            this.discoAt = Date.now() - (this.o.discoveryTtlSec - 60) * 1000; // over ~1 min opnieuw proberen
            return this.disco;
          }
          throw e;
        })
        .finally(() => { this.discoPending = null; });
    }
    return this.discoPending;
  }

  async #fetchDiscovery() {
    const url = `${this.expectedIssuer}/.well-known/openid-configuration`;
    const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(this.o.httpTimeoutMs), redirect: 'error' });
    if (!res.ok) throw new OidcError('discovery_failed', `Discovery gaf HTTP ${res.status}`);
    const d = await res.json();
    if (d.issuer !== this.expectedIssuer) throw new OidcError('discovery_issuer', `Issuer in discovery (${d.issuer}) wijkt af van verwacht (${this.expectedIssuer})`);
    for (const k of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) {
      if (typeof d[k] !== 'string') throw new OidcError('discovery_invalid', `Discovery mist ${k}`);
      const u = new URL(d[k]);
      if (u.protocol !== 'https:' && !this.o.allowInsecureHttp) throw new OidcError('discovery_invalid', `${k} is geen https`);
    }
    if (Array.isArray(d.id_token_signing_alg_values_supported) && !d.id_token_signing_alg_values_supported.includes('RS256')) {
      throw new OidcError('discovery_invalid', 'IdP ondersteunt geen RS256 voor id_tokens');
    }
    if (d.jwks_uri !== this.jwksUri) {
      // jose cachet de sleutels en haalt ze opnieuw op bij een onbekende `kid` (sleutelrotatie),
      // met een cooldown zodat een aanvaller geen fetch-storm kan veroorzaken.
      this.jwks = jose.createRemoteJWKSet(new URL(d.jwks_uri), { timeoutDuration: this.o.httpTimeoutMs, cooldownDuration: this.o.jwksCooldownMs, cacheMaxAge: 24 * 3600_000 });
      this.jwksUri = d.jwks_uri;
    }
    return d;
  }

  // ---------------------------------------------------------- stap 1: naar de IdP
  async createAuthRequest({ returnTo = '/' } = {}) {
    const d = await this.discovery();
    const txn = {
      state: randomToken(), nonce: randomToken(), codeVerifier: randomToken(),
      returnTo: safeReturnTo(returnTo), createdAt: Date.now(),
    };
    const url = new URL(d.authorization_endpoint);
    const p = url.searchParams;
    p.set('client_id', this.o.clientId);
    p.set('response_type', 'code');
    p.set('response_mode', 'query');
    p.set('redirect_uri', this.o.redirectUri);
    p.set('scope', this.o.scopes);
    p.set('state', txn.state);
    p.set('nonce', txn.nonce);
    p.set('code_challenge', pkceChallenge(txn.codeVerifier));
    p.set('code_challenge_method', 'S256');
    if (this.o.prompt) p.set('prompt', this.o.prompt);
    return { url: url.toString(), txn };
  }

  // ---------------------------------------------------------- stap 2: terug van de IdP
  async handleCallback(query, txn) {
    if (!txn) throw new OidcError('no_transaction', 'Geen (geldige) login-transactie gevonden. Is de inlogpagina te lang open geweest?');
    if (Date.now() - txn.createdAt > this.o.txnMaxAgeSec * 1000) throw new OidcError('transaction_expired', 'De inlogpoging is verlopen.');
    if (!TOKEN_RE.test(String(query.state || '')) || !safeEqual(query.state, txn.state)) throw new OidcError('state_mismatch', 'Ongeldige state-parameter.');
    const d = await this.discovery();
    // RFC 9207: als de IdP een `iss` meestuurt, moet die kloppen (mix-up-aanvallen)
    if (query.iss != null && query.iss !== d.issuer) throw new OidcError('iss_mismatch', 'Ongeldige iss-parameter in de callback.');
    if (query.error) throw new OidcError('idp_error', 'De identity provider weigerde de aanmelding.', `${query.error}: ${String(query.error_description || '').slice(0, 300)}`);
    if (typeof query.code !== 'string' || !query.code || query.code.length > 4096) throw new OidcError('no_code', 'Geen autorisatiecode ontvangen.');

    const tokens = await this.#exchangeCode(d, query.code, txn.codeVerifier);
    const claims = await this.validateIdToken(tokens.id_token, txn.nonce);
    return { claims, tokens };
  }

  async #exchangeCode(d, code, codeVerifier) {
    const body = new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: this.o.redirectUri,
      client_id: this.o.clientId, client_secret: this.o.clientSecret, code_verifier: codeVerifier,
    });
    let res;
    try {
      res = await fetch(d.token_endpoint, {
        method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(this.o.httpTimeoutMs),
        headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      });
    } catch (e) { throw new OidcError('token_network', 'Kon de token-endpoint niet bereiken.', e.message); }
    let json = null;
    try { json = await res.json(); } catch { /* geen json */ }
    if (!res.ok) throw new OidcError('token_error', 'Het inwisselen van de autorisatiecode is mislukt.', `HTTP ${res.status} ${json?.error || ''}: ${String(json?.error_description || '').slice(0, 300)}`);
    if (!json || typeof json.id_token !== 'string') throw new OidcError('no_id_token', 'Geen id_token ontvangen.');
    if (json.token_type && String(json.token_type).toLowerCase() !== 'bearer') throw new OidcError('token_type', 'Onverwacht token_type.');
    return json;
  }

  // ---------------------------------------------------------- id_token valideren
  async validateIdToken(idToken, expectedNonce) {
    const d = await this.discovery();
    let payload, protectedHeader;
    try {
      ({ payload, protectedHeader } = await jose.jwtVerify(idToken, this.jwks, {
        algorithms: ['RS256'],                       // nooit 'none' of HS* (key-confusion)
        issuer: d.issuer,
        audience: this.o.clientId,
        clockTolerance: this.o.clockToleranceSec,
        maxTokenAge: this.o.maxTokenAgeSec,          // vereist ook iat
        requiredClaims: ['iss', 'sub', 'aud', 'exp', 'iat', 'nonce'],
      }));
    } catch (e) {
      throw new OidcError('id_token_invalid', 'Het id_token is ongeldig.', `${e.code || e.name}: ${e.message}`);
    }
    if (protectedHeader.crit) throw new OidcError('id_token_invalid', 'Onbekende crit-header.');
    if (!safeEqual(payload.nonce, expectedNonce)) throw new OidcError('nonce_mismatch', 'Ongeldige nonce (mogelijke replay).');
    if (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== this.o.clientId) {
      throw new OidcError('azp_mismatch', 'azp-claim ontbreekt of klopt niet.');
    }
    if (this.o.tenantId) {
      if (!payload.tid || payload.tid.toLowerCase() !== this.o.tenantId.toLowerCase()) throw new OidcError('tenant_mismatch', 'Het token komt uit een andere tenant.');
      if (!payload.oid) throw new OidcError('id_token_invalid', 'oid-claim ontbreekt.');
    }
    return payload;
  }

  async endSessionUrl(postLogoutRedirectUri) {
    const d = await this.discovery().catch(() => null);
    if (!d?.end_session_endpoint) return postLogoutRedirectUri;
    const u = new URL(d.end_session_endpoint);
    u.searchParams.set('post_logout_redirect_uri', postLogoutRedirectUri);
    u.searchParams.set('client_id', this.o.clientId);
    return u.toString();
  }
}

// Alleen relatieve paden binnen de eigen site (voorkomt open redirects).
export function safeReturnTo(v) {
  const s = String(v || '/');
  if (!s.startsWith('/') || s.startsWith('//') || s.startsWith('/\\') || /[\r\n\t]/.test(s) || s.length > 200) return '/';
  try { const u = new URL(s, 'http://x'); if (u.host !== 'x') return '/'; return u.pathname + u.search; } catch { return '/'; }
}
