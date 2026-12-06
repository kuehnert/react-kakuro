// Version: 2026-12-05
// Minimal HS256 JWT implementation on node:crypto.
// Replaces the old jsonwebtoken package, whose dependencies no longer
// load on modern Node (buffer.SlowBuffer was removed).
const crypto = require('node:crypto');

const b64url = data => Buffer.from(data).toString('base64url');

function sign(payload, secret) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  const signature = b64url(
    crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${signature}`;
}

function verify(token, secret) {
  if (typeof token !== 'string') {
    throw new Error('Invalid token');
  }
  const [header, body, signature] = token.split('.');
  if (header === undefined || body === undefined || signature === undefined) {
    throw new Error('Invalid token');
  }

  const expected = b64url(
    crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest()
  );
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error('Invalid signature');
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    throw new Error('Invalid token');
  }

  if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
    throw new Error('Token expired');
  }
  return payload;
}

module.exports = { sign, verify };
