// Minimal Web Push sender (RFC 8291 message encryption + RFC 8292 VAPID), using only the built-in Web Crypto API.
// No npm packages, so it runs the same on Supabase Edge Functions (Deno) and in Node for testing.

export interface PushSubscriptionKeys {
  endpoint: string;
  p256dh: string; // browser's public key (base64url)
  auth: string;   // browser's auth secret (base64url)
}

export interface VapidKeys {
  publicKey: string;  // 65-byte uncompressed P-256 point, base64url (also given to the browser)
  privateKey: string; // 32-byte private scalar, base64url (secret, server only)
  subject: string;    // "mailto:you@example.com" or the app's https URL
}

export interface PushResult {
  ok: boolean;
  status: number;
  gone: boolean; // true = this subscription no longer exists; delete it
  body?: string;
}

const enc = new TextEncoder();

// Byte arrays backed by a plain ArrayBuffer (what Web Crypto and fetch accept)
type Bytes = Uint8Array<ArrayBuffer>;
const utf8 = (s: string): Bytes => new Uint8Array(enc.encode(s));

export const b64urlEncode = (bytes: Uint8Array): string => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const b64urlDecode = (s: string): Bytes => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

const concat = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

const hkdf = async (salt: Bytes, ikm: Bytes, info: Bytes, bytes: number): Promise<Bytes> => {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8);
  return new Uint8Array(bits);
};

/** Encrypt a payload for one browser (Content-Encoding: aes128gcm, a single record). */
export const encryptPayload = async (payload: Uint8Array, p256dh: string, authSecret: string): Promise<Bytes> => {
  const uaPublic = b64urlDecode(p256dh);
  const auth = b64urlDecode(authSecret);
  if (uaPublic.length !== 65 || auth.length < 16) throw new Error('Invalid subscription keys');

  // One-time key pair for this message
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));

  const keyInfo = concat(utf8('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(auth, ecdhSecret, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, utf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, utf8('Content-Encoding: nonce\0'), 12);

  const recordSize = 4096;
  if (payload.length + 1 + 16 > recordSize) throw new Error('Payload too large');
  const padded = concat(payload, new Uint8Array([2])); // 0x02 = last (and only) record
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, padded));

  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, recordSize);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
};

let cachedSigningKey: { pub: string; key: CryptoKey } | null = null;

const vapidSigningKey = async (vapid: VapidKeys): Promise<CryptoKey> => {
  if (cachedSigningKey?.pub === vapid.publicKey) return cachedSigningKey.key;
  const pub = b64urlDecode(vapid.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID public key must be an uncompressed P-256 point');
  const jwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x: b64urlEncode(pub.slice(1, 33)),
    y: b64urlEncode(pub.slice(33, 65)),
    d: vapid.privateKey,
    ext: false,
  };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  cachedSigningKey = { pub: vapid.publicKey, key };
  return key;
};

/** VAPID "Authorization" header value for one push service (audience = the endpoint's origin). */
export const vapidAuthHeader = async (endpoint: string, vapid: VapidKeys): Promise<string> => {
  const aud = new URL(endpoint).origin;
  const header = b64urlEncode(utf8(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64urlEncode(utf8(JSON.stringify({
    aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: vapid.subject,
  })));
  const unsigned = `${header}.${claims}`;
  const key = await vapidSigningKey(vapid);
  // Web Crypto returns the raw r||s signature, which is exactly what JWS ES256 needs
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(unsigned)));
  return `vapid t=${unsigned}.${b64urlEncode(sig)}, k=${vapid.publicKey}`;
};

/** Send one push message. `ttlSeconds` = how long the push service keeps it if the phone is offline. */
export const sendPush = async (
  sub: PushSubscriptionKeys,
  message: unknown,
  vapid: VapidKeys,
  opts: { ttlSeconds?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; topic?: string } = {},
): Promise<PushResult> => {
  const body = await encryptPayload(utf8(JSON.stringify(message)), sub.p256dh, sub.auth);
  const headers: Record<string, string> = {
    'Authorization': await vapidAuthHeader(sub.endpoint, vapid),
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    'TTL': String(opts.ttlSeconds ?? 12 * 60 * 60),
    'Urgency': opts.urgency ?? 'normal',
  };
  if (opts.topic) headers['Topic'] = opts.topic; // newer message with the same topic replaces an undelivered one

  const res = await fetch(sub.endpoint, { method: 'POST', headers, body });
  const text = res.ok ? undefined : (await res.text().catch(() => '')).slice(0, 300);
  return { ok: res.ok, status: res.status, gone: res.status === 404 || res.status === 410, body: text };
};

/** Make a new VAPID key pair (run once; keep the private key secret). */
export const generateVapidKeys = async (): Promise<{ publicKey: string; privateKey: string }> => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: b64urlEncode(pub), privateKey: jwk.d! };
};
