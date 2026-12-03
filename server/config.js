// =====================================================================
//  Configuratie via omgevingsvariabelen (zie README en .env.example).
//  Bij een ongeldige configuratie stopt de server direct met een duidelijke
//  melding: liever niet starten dan onveilig starten.
// =====================================================================
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
const bool = (v) => /^(1|true|yes|ja)$/i.test(String(v || ''));
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function trustProxy(v) {
  if (v == null || v === '') return false;
  if (/^\d+$/.test(v)) return Number(v);
  if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
  return v; // bv. "loopback, uniquelocal" of een IP/subnet
}

const publicUrl = (env.PUBLIC_URL || '').replace(/\/+$/, '');
const mode = (env.AUTH_MODE || 'none').toLowerCase();
const tenantId = env.OIDC_TENANT_ID || '';

export const config = {
  root: ROOT,
  port: Number(env.PORT || 3000),
  publicUrl,
  trustProxy: trustProxy(env.TRUST_PROXY),
  dataDir: path.resolve(env.DATA_DIR || path.join(ROOT, 'data')),
  hostPin: String(env.HOST_PIN || 'pension'),
  auth: {
    mode,                                   // 'none' | 'oidc'
    tenantId,
    clientId: env.OIDC_CLIENT_ID || '',
    clientSecret: env.OIDC_CLIENT_SECRET || '',
    // Entra ID v2-endpoint van één tenant. Alleen overschrijven voor tests of andere IdP's.
    authority: (env.OIDC_AUTHORITY || (tenantId ? `https://login.microsoftonline.com/${tenantId}/v2.0` : '')).replace(/\/+$/, ''),
    entra: !env.OIDC_AUTHORITY || /login\.microsoftonline\.(com|us)|login\.partner\.microsoftonline\.cn/.test(env.OIDC_AUTHORITY),
    scopes: env.OIDC_SCOPES || 'openid profile email',
    hostRoles: list(env.OIDC_HOST_ROLES ?? 'Pension.Regie'),
    hostUsers: list(env.OIDC_HOST_USERS).map((s) => s.toLowerCase()),
    playerRoles: list(env.OIDC_PLAYER_ROLES),
    nameStyle: (env.OIDC_NAME_STYLE || 'first').toLowerCase(), // 'first' | 'full'
    prompt: env.OIDC_PROMPT || '',                              // bv. 'select_account'
    sessionSecret: env.SESSION_SECRET || '',
    sessionHours: Number(env.SESSION_HOURS || 12),
    discoveryTtlSec: Number(env.OIDC_DISCOVERY_TTL || 3600),
    clockToleranceSec: Number(env.OIDC_CLOCK_TOLERANCE || 120),
    allowInsecureHttp: bool(env.OIDC_ALLOW_INSECURE_HTTP),      // alleen voor lokale test-IdP's
  },
};

export function validateConfig() {
  const errs = [];
  const a = config.auth;
  if (!['none', 'oidc'].includes(a.mode)) errs.push(`AUTH_MODE moet 'none' of 'oidc' zijn (nu: '${a.mode}').`);
  if (config.publicUrl) {
    try { new URL(config.publicUrl); } catch { errs.push('PUBLIC_URL is geen geldige URL.'); }
  }
  if (a.mode === 'oidc') {
    if (!config.publicUrl) errs.push('PUBLIC_URL is verplicht met AUTH_MODE=oidc (de redirect-URI wordt hieruit gebouwd, nooit uit de Host-header).');
    else if (!config.publicUrl.startsWith('https://') && !a.allowInsecureHttp) errs.push('PUBLIC_URL moet https:// zijn met AUTH_MODE=oidc.');
    if (!a.clientId) errs.push('OIDC_CLIENT_ID ontbreekt.');
    if (!a.clientSecret) errs.push('OIDC_CLIENT_SECRET ontbreekt.');
    if (!a.authority) errs.push('OIDC_TENANT_ID (of OIDC_AUTHORITY) ontbreekt.');
    if ((a.entra || a.tenantId) && !GUID.test(a.tenantId)) errs.push("OIDC_TENANT_ID moet een tenant-GUID zijn (geen 'common' of 'organizations').");
    if (a.authority && !a.authority.startsWith('https://') && !a.allowInsecureHttp) errs.push('OIDC_AUTHORITY moet https:// zijn.');
    if (Buffer.byteLength(a.sessionSecret) < 32) errs.push('SESSION_SECRET moet minstens 32 tekens zijn (genereer bv. met: openssl rand -base64 48).');
    if (!a.hostRoles.length && !a.hostUsers.length) errs.push('Stel OIDC_HOST_ROLES en/of OIDC_HOST_USERS in, anders kan niemand de regiekamer in.');
    if (!['first', 'full'].includes(a.nameStyle)) errs.push("OIDC_NAME_STYLE moet 'first' of 'full' zijn.");
    if (a.allowInsecureHttp) console.warn('⚠  OIDC_ALLOW_INSECURE_HTTP staat aan. Alleen gebruiken voor lokale tests!');
  } else if (env.NODE_ENV === 'production') {
    console.warn('⚠  AUTH_MODE=none in productie: iedereen met de link kan meespelen en de regie-PIN is de enige beveiliging.');
    // De standaard-PIN staat in de README: in productie dus een eigen, niet te korte PIN verplicht.
    if (!env.HOST_PIN || config.hostPin === 'pension' || config.hostPin.length < 8) {
      errs.push("HOST_PIN moet in productie (AUTH_MODE=none) zelf ingesteld zijn: minstens 8 tekens en niet 'pension'.");
    }
  }
  if (errs.length) {
    console.error('\n✖  Ongeldige configuratie:\n' + errs.map((e) => `   - ${e}`).join('\n') + '\n');
    process.exit(1);
  }
}
