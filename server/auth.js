const crypto = require('node:crypto');

const COOKIE_NAME = 'bafana_session';
const SESSION_DURATION = 8 * 60 * 60 * 1000;

function constantTimeEqual(left, right) {
  const leftHash = crypto.createHash('sha256').update(String(left)).digest();
  const rightHash = crypto.createHash('sha256').update(String(right)).digest();
  return crypto.timingSafeEqual(leftHash, rightHash);
}

function configured() {
  return Boolean(
    process.env.SHOP_USERNAME &&
    process.env.SHOP_PASSWORD &&
    process.env.SESSION_SECRET &&
    process.env.SESSION_SECRET.length >= 32
  );
}

function createToken() {
  const payload = Buffer.from(JSON.stringify({
    username: process.env.SHOP_USERNAME,
    expires: Date.now() + SESSION_DURATION,
    nonce: crypto.randomBytes(16).toString('hex')
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', process.env.SESSION_SECRET)
    .update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function authenticated(req) {
  if (!configured()) return false;
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';')
    .map(cookie => cookie.trim().split(/=(.*)/s).slice(0, 2))
    .filter(([name, value]) => name && value !== undefined));
  const token = cookies[COOKIE_NAME] || '';
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return false;
  const expected = crypto.createHmac('sha256', process.env.SESSION_SECRET)
    .update(payload).digest('base64url');
  if (!constantTimeEqual(signature, expected)) return false;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return session.username === process.env.SHOP_USERNAME &&
      Number.isFinite(session.expires) && session.expires > Date.now();
  } catch {
    return false;
  }
}

function cookieOptions(req) {
  const secure = req.secure || req.get('x-forwarded-proto') === 'https';
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

function setSessionCookie(req, res) {
  const secure = req.secure || req.get('x-forwarded-proto') === 'https';
  res.set('Set-Cookie', `${COOKIE_NAME}=${createToken()}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DURATION / 1000}${secure ? '; Secure' : ''}`);
}

function clearSessionCookie(req, res) {
  res.set('Set-Cookie', cookieOptions(req));
}

function credentialsMatch(username, password) {
  return configured() &&
    constantTimeEqual(username, process.env.SHOP_USERNAME) &&
    constantTimeEqual(password, process.env.SHOP_PASSWORD);
}

module.exports = {
  authenticated,
  clearSessionCookie,
  configured,
  credentialsMatch,
  setSessionCookie
};
