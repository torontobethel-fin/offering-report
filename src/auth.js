'use strict';

const crypto = require('node:crypto');

const COOKIE = 'offering_session';
const SESSION_SECONDS = 12 * 60 * 60;

const deriveKey = (password) => crypto.scryptSync(password.normalize('NFC'), 'offering-report-session', 32);

// One shared password. The key that signs sessions is derived from it, so
// changing the password also signs everyone out.
function createAuth(password, { secureCookie }) {
  const key = deriveKey(password);
  const sign = (text) => crypto.createHmac('sha256', key).update(text).digest();

  const cookie = (value, maxAge) =>
    `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secureCookie ? '; Secure' : ''}`;

  return {
    passwordMatches(attempt) {
      if (typeof attempt !== 'string' || attempt.length > 200) return false;
      return crypto.timingSafeEqual(deriveKey(attempt), key);
    },

    sessionCookie(now = Date.now()) {
      const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
      return cookie(`${expires}.${sign(expires).toString('hex')}`, SESSION_SECONDS);
    },

    clearCookie: () => cookie('', 0),

    isSignedIn(cookieHeader, now = Date.now()) {
      const match = new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([0-9a-f]{64})(?:;|$)`).exec(cookieHeader || '');
      if (!match || Number(match[1]) * 1000 <= now) return false;
      return crypto.timingSafeEqual(Buffer.from(match[2], 'hex'), sign(match[1]));
    },
  };
}

module.exports = { createAuth };
